<?php

namespace App\Tests\Unit\Entity;

use App\Entity\Embeddable\ParentalConsent;
use App\Entity\Organization;
use App\Entity\Skill;
use App\Entity\User;
use App\Enum\ValidationStatus;
use PHPUnit\Framework\TestCase;

/**
 * Compte utilisateur : disponibilités, autorisation parentale, RGPD (EF-34).
 */
final class UserTest extends TestCase
{
    public function testDefaults(): void
    {
        $user = new User('Camille', 'Martin');

        self::assertTrue($user->isAdult());
        self::assertFalse($user->isDeleted());
        self::assertFalse($user->isTwoFactorEnabled());
        self::assertNull($user->getParentalConsent(), 'Pas d\'autorisation tant que rien n\'est déposé.');
        self::assertSame([], $user->getAvailabilityByEvent());
    }

    public function testParentalConsentIsNullUntilAStatusIsSet(): void
    {
        $user = (new User('Léo', 'Petit'))->setIsAdult(false);

        $user->setParentalConsent((new ParentalConsent())->setFileName('autorisation.pdf'));
        self::assertNull($user->getParentalConsent(), 'Un statut vide signifie « pas d\'autorisation ».');

        $user->setParentalConsent((new ParentalConsent())->setStatus(ValidationStatus::Pending)->setFileName('autorisation.pdf'));
        self::assertSame(ValidationStatus::Pending, $user->getParentalConsent()?->getStatus());

        $user->setParentalConsent(null);
        self::assertNull($user->getParentalConsent());
    }

    public function testAvailabilityCollections(): void
    {
        $user = new User('Camille', 'Martin');

        $slot = $user->addRecurringSlot(6, '09:00', '18:00');
        $exception = $user->addAvailabilityException(new \DateTimeImmutable('2027-12-24'), 'Réveillon');

        self::assertSame($user, $slot->getUser());
        self::assertSame(6, $slot->getWeekday());
        self::assertCount(1, $user->getRecurringSlots());
        self::assertSame('Réveillon', $exception->getNote());
        self::assertCount(1, $user->getAvailabilityExceptions());

        $user->removeRecurringSlot($slot);
        $user->removeAvailabilityException($exception);
        self::assertCount(0, $user->getRecurringSlots());
        self::assertCount(0, $user->getAvailabilityExceptions());
    }

    public function testRecurringSlotWeekdayMustBeBetweenSundayAndSaturday(): void
    {
        $user = new User('Camille', 'Martin');
        $user->addRecurringSlot(0, '09:00', '12:00');

        $this->expectException(\InvalidArgumentException::class);
        $user->addRecurringSlot(7, '09:00', '12:00');
    }

    public function testDeleteAccountAnonymisesPersonalData(): void
    {
        $user = $this->fullUser();

        $user->deleteAccount();

        self::assertTrue($user->isDeleted());
        self::assertSame('Utilisateur', $user->getFirstName());
        self::assertSame('supprimé', $user->getLastName());
        self::assertNull($user->getEmail());
        self::assertNull($user->getMobile());
        self::assertFalse($user->isMobileVerified());
        self::assertNull($user->getAvatarUrl());
        self::assertFalse($user->isTwoFactorEnabled());
        self::assertNull($user->getParentalConsent());
        self::assertSame([], $user->getAvailabilityByEvent());
        self::assertCount(0, $user->getVolunteerSkills());
        self::assertCount(0, $user->getRecurringSlots());
        self::assertCount(0, $user->getAvailabilityExceptions());
        self::assertCount(0, $user->getDevices());
    }

    public function testDeleteAccountKeepsTheIdentifierForHistory(): void
    {
        $user = $this->fullUser();
        $id = $user->getId();
        $createdAt = $user->getCreatedAt();

        $user->deleteAccount();

        self::assertSame($id, $user->getId());
        self::assertSame($createdAt, $user->getCreatedAt());
    }

    public function testExportContainsPersonalData(): void
    {
        $user = $this->fullUser();

        $export = $user->exportData();

        self::assertSame((string) $user->getId(), $export['id']);
        self::assertSame('Camille', $export['firstName']);
        self::assertSame('camille@example.org', $export['email']);
        self::assertSame('+33612345678', $export['mobile']);
        self::assertSame('validated', $export['parentalConsent']['status']);
        self::assertSame([['skill' => 'PSC1', 'status' => 'declared', 'expiresAt' => null]], $export['skills']);
        self::assertSame([['weekday' => 6, 'start' => '09:00', 'end' => '18:00']], $export['availability']['recurring']);
        self::assertSame([['date' => '2027-12-24', 'note' => null]], $export['availability']['exceptions']);
        self::assertSame(['event-1' => ['shift-1']], $export['availability']['byEvent']);
        self::assertNotFalse(json_encode($export), 'L\'export doit être sérialisable en JSON.');
    }

    public function testExportWithoutParentalConsent(): void
    {
        $export = (new User('Camille', 'Martin'))->exportData();

        self::assertNull($export['parentalConsent']);
        self::assertSame([], $export['memberships']);
    }

    private function fullUser(): User
    {
        $user = (new User('Camille', 'Martin'))
            ->setEmail('camille@example.org')
            ->setMobile('+33612345678')
            ->setMobileVerified(true)
            ->setAvatarUrl('https://example.org/a.png')
            ->setTwoFactorEnabled(true)
            ->setAvailabilityByEvent(['event-1' => ['shift-1']])
            ->setParentalConsent((new ParentalConsent())->setStatus(ValidationStatus::Validated));
        $user->addVolunteerSkill(new Skill(new Organization('Festival', 'association'), 'PSC1'));
        $user->addRecurringSlot(6, '09:00', '18:00');
        $user->addAvailabilityException(new \DateTimeImmutable('2027-12-24'));

        return $user;
    }
}
