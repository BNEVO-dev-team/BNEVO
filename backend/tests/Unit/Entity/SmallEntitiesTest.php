<?php

namespace App\Tests\Unit\Entity;

use App\Entity\ActionToken;
use App\Entity\Assignment;
use App\Entity\AuditEntry;
use App\Entity\Device;
use App\Entity\Event;
use App\Entity\LoginLink;
use App\Entity\Membership;
use App\Entity\Notification;
use App\Entity\Organization;
use App\Entity\ReplacementRequest;
use App\Entity\SatisfactionResponse;
use App\Entity\Session;
use App\Entity\Skill;
use App\Entity\Team;
use App\Entity\User;
use App\Security\SecretToken;
use App\Entity\VolunteerSkill;
use App\Enum\AssignmentStatus;
use App\Enum\NotificationType;
use App\Enum\Role;
use App\Enum\Tier;
use App\Enum\ValidationStatus;
use App\Enum\WithdrawalReason;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Règles portées par les entités plus simples.
 */
final class SmallEntitiesTest extends TestCase
{
    public function testOrganizationDefaults(): void
    {
        $organization = new Organization('Festival', 'association');

        self::assertSame(36, $organization->getRetentionMonths(), 'EF-35 : 36 mois par défaut.');
        self::assertSame(Tier::Discovery, $organization->getSubscription()->getTier());
        self::assertSame(0, $organization->getSubscription()->getMaxActiveVolunteers());
        self::assertFalse($organization->isPremium());

        $organization->getSubscription()->setTier(Tier::Premium);
        self::assertTrue($organization->isPremium());
    }

    public function testVolunteerLimitIsUnlimitedWhenZero(): void
    {
        $organization = new Organization('Festival', 'association');

        $organization->checkVolunteerLimit();

        $this->addToAssertionCount(1);
    }

    public function testShiftRejectsEndBeforeStart(): void
    {
        $organization = new Organization('Festival', 'association');
        $event = new Event($organization, 'Fête', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 18:00'));

        $this->expectException(\InvalidArgumentException::class);
        $event->addShift(new Team($organization, 'Buvette'), 'Caisse', new \DateTimeImmutable('2027-06-01 12:00'), new \DateTimeImmutable('2027-06-01 10:00'));
    }

    public function testShiftQrCodeAndRequiredSkillsWithoutDuplicates(): void
    {
        $organization = new Organization('Festival', 'association');
        $event = new Event($organization, 'Fête', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 18:00'));
        $shift = $event->addShift(new Team($organization, 'Buvette'), 'Caisse', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 12:00'));
        $skill = new Skill($organization, 'PSC1');

        $shift->addRequiredSkill($skill)->addRequiredSkill($skill);

        self::assertSame('bnevo:shift:'.$shift->getId()->toRfc4122(), $shift->generateQrCode());
        self::assertCount(1, $shift->getRequiredSkills());
        self::assertSame(1, $shift->getMinStaff());
        self::assertSame(1, $shift->getMaxStaff());
    }

    public function testVolunteerSkillExpiry(): void
    {
        $skill = new VolunteerSkill(new User('A', 'B'), new Skill(new Organization('Festival', 'association'), 'PSC1'));

        self::assertSame(ValidationStatus::Declared, $skill->getStatus());
        self::assertFalse($skill->isExpired(), 'Sans date, la compétence n\'expire pas.');

        $skill->setExpiresAt(new \DateTimeImmutable('2027-01-01'));
        self::assertFalse($skill->isExpired(new \DateTimeImmutable('2026-12-31')));
        self::assertTrue($skill->isExpired(new \DateTimeImmutable('2027-01-02')));
    }

    /** @return iterable<string, array{int}> */
    public static function invalidRatings(): iterable
    {
        yield 'zéro' => [0];
        yield 'six' => [6];
        yield 'négatif' => [-1];
    }

    #[DataProvider('invalidRatings')]
    public function testSatisfactionRatingMustBeBetweenOneAndFive(int $rating): void
    {
        $this->expectException(\InvalidArgumentException::class);

        new SatisfactionResponse($this->event(), new User('A', 'B'), $rating, SatisfactionResponse::WOULD_RETURN_YES);
    }

    public function testSatisfactionWouldReturnMustBeAKnownValue(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        new SatisfactionResponse($this->event(), new User('A', 'B'), 4, 'jamais');
    }

    public function testValidSatisfactionResponse(): void
    {
        $response = new SatisfactionResponse($this->event(), new User('A', 'B'), 5, SatisfactionResponse::WOULD_RETURN_MAYBE, 'Super');

        self::assertSame(5, $response->getRating());
        self::assertSame('peut_etre', $response->getWouldReturn());
        self::assertSame('Super', $response->getComment());
    }

    public function testLoginLinkIsSingleUse(): void
    {
        $link = new LoginLink(new User('A', 'B'), new \DateTimeImmutable('+15 minutes'));

        // Seule l'empreinte du jeton est conservée ; le jeton en clair n'existe que sur l'instance créée.
        self::assertMatchesRegularExpression('/^[0-9a-f]{64}$/', (string) $link->getPlainToken());
        self::assertSame(SecretToken::hash((string) $link->getPlainToken()), $link->getTokenHash());
        self::assertNotSame($link->getPlainToken(), $link->getTokenHash());
        self::assertTrue($link->isValid());

        $link->consume();
        self::assertNotNull($link->getUsedAt());
        self::assertFalse($link->isValid());

        $this->expectException(\DomainException::class);
        $link->consume();
    }

    public function testExpiredLoginLinkCannotBeConsumed(): void
    {
        $link = new LoginLink(new User('A', 'B'), new \DateTimeImmutable('-1 second'));

        self::assertFalse($link->isValid());
        $this->expectException(\DomainException::class);
        $link->consume();
    }

    public function testActionTokenForConfirmation(): void
    {
        $assignment = $this->assignment();

        $token = ActionToken::forConfirmation($assignment, new \DateTimeImmutable('+2 days'));

        self::assertSame(ActionToken::TYPE_CONFIRMATION, $token->getType());
        self::assertSame($assignment->getVolunteer(), $token->getUser());
        self::assertSame($assignment, $token->getAssignment());
        self::assertNull($token->getRequest());

        $token->consume();
        $this->expectException(\DomainException::class);
        $token->consume();
    }

    public function testActionTokenForReplacement(): void
    {
        $assignment = $this->assignment();
        $assignment->withdraw(WithdrawalReason::Other);
        $request = new ReplacementRequest($assignment);
        $user = new User('C', 'D');

        $token = ActionToken::forReplacement($request, $user, new \DateTimeImmutable('+30 minutes'));

        self::assertSame(ActionToken::TYPE_REPLACEMENT, $token->getType());
        self::assertSame($user, $token->getUser());
        self::assertSame($request, $token->getRequest());
        self::assertNull($token->getAssignment());
        self::assertNotSame($token->getTokenHash(), ActionToken::forReplacement($request, $user, new \DateTimeImmutable('+30 minutes'))->getTokenHash());
        self::assertSame(SecretToken::hash((string) $token->getPlainToken()), $token->getTokenHash());
    }

    public function testSessionExpiry(): void
    {
        $user = new User('A', 'B');
        $membership = new Membership($user, new Organization('Festival', 'association'), Role::Organizer);
        $session = new Session($user, $membership, new \DateTimeImmutable('2027-01-01 12:00'));

        self::assertFalse($session->isExpired(new \DateTimeImmutable('2027-01-01 11:59')));
        self::assertTrue($session->isExpired(new \DateTimeImmutable('2027-01-01 12:00')));
        self::assertSame(SecretToken::hash((string) $session->getPlainToken()), $session->getTokenHash());
        self::assertFalse($session->isTwoFactorPassed());
    }

    public function testDeviceTouchUpdatesLastActivity(): void
    {
        $device = new Device(new User('A', 'B'), 'Chrome');
        $before = $device->getLastActiveAt();
        usleep(1000);

        $device->touch();

        self::assertGreaterThan($before, $device->getLastActiveAt());
        self::assertFalse($device->isCurrent());
    }

    public function testNotificationIsUnreadUntilMarked(): void
    {
        $notification = new Notification(new User('A', 'B'), 'Titre', 'Message');

        self::assertSame(NotificationType::Info, $notification->getType());
        self::assertFalse($notification->isRead());

        $notification->markAsRead();
        self::assertTrue($notification->isRead());
    }

    public function testAuditEntryWithoutAuthorIsASystemAction(): void
    {
        $organization = new Organization('Festival', 'association');

        self::assertTrue((new AuditEntry($organization, null, 'Remplacement · escalade', 'Caisse'))->isSystem());
        self::assertFalse((new AuditEntry($organization, new User('A', 'B'), 'Désistement', 'Caisse', 'confirmed', 'withdrawn'))->isSystem());
    }

    private function event(): Event
    {
        return new Event(new Organization('Festival', 'association'), 'Fête', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 18:00'));
    }

    private function assignment(): Assignment
    {
        $event = $this->event();
        $shift = $event->addShift(new Team($event->getOrganization(), 'Buvette'), 'Caisse', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 12:00'));

        return new Assignment($shift, new User('A', 'B'), Assignment::SOURCE_PROPOSAL, AssignmentStatus::Proposed);
    }
}
