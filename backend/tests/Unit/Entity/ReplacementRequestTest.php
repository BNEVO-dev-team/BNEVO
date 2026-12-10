<?php

namespace App\Tests\Unit\Entity;

use App\Entity\Assignment;
use App\Entity\Event;
use App\Entity\Organization;
use App\Entity\ReplacementRequest;
use App\Entity\Solicitation;
use App\Entity\Team;
use App\Entity\User;
use App\Enum\AssignmentStatus;
use App\Enum\Channel;
use App\Enum\ReplacementStatus;
use App\Enum\SolicitationStatus;
use App\Enum\WithdrawalReason;
use PHPUnit\Framework\TestCase;

/**
 * Cascade de remplacement (RG-01 à RG-09) : vagues, réponses, escalade, abandon.
 */
final class ReplacementRequestTest extends TestCase
{
    private Assignment $withdrawn;
    private ReplacementRequest $request;

    protected function setUp(): void
    {
        $organization = new Organization('Festival', 'association');
        $event = new Event($organization, 'Fête', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 18:00'));
        $shift = $event->addShift(new Team($organization, 'Buvette'), 'Caisse', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 12:00'));

        $this->withdrawn = new Assignment($shift, new User('Alex', 'Désisté'), Assignment::SOURCE_REGISTRATION, AssignmentStatus::Confirmed);
        $this->withdrawn->withdraw(WithdrawalReason::Personal);
        $this->request = new ReplacementRequest($this->withdrawn);
    }

    public function testNewRequestIsInProgressWithoutWave(): void
    {
        self::assertSame(ReplacementStatus::InProgress, $this->request->getStatus());
        self::assertSame(0, $this->request->getWave());
        self::assertNull($this->request->getWaveStartedAt());
        self::assertSame($this->withdrawn->getShift(), $this->request->getShift());
        self::assertSame($this->withdrawn, $this->request->getWithdrawnAssignment());
        self::assertTrue($this->request->isOpen());
    }

    public function testLaunchWaveSolicitsEachVolunteerOnTheGivenChannels(): void
    {
        $volunteers = [new User('A', 'A'), new User('B', 'B')];

        $created = $this->request->launchWave($volunteers, [Channel::Notification, Channel::Email, Channel::Email]);

        self::assertSame(1, $this->request->getWave());
        self::assertNotNull($this->request->getWaveStartedAt());
        self::assertCount(2, $created);
        self::assertCount(2, $this->request->getSolicitations());
        foreach ($created as $i => $solicitation) {
            self::assertSame($volunteers[$i], $solicitation->getVolunteer());
            self::assertSame(1, $solicitation->getWave());
            self::assertSame(SolicitationStatus::Sent, $solicitation->getStatus());
            self::assertSame([Channel::Notification, Channel::Email], $solicitation->getChannels(), 'Canaux dédoublonnés.');
        }
    }

    public function testANewWaveExpiresUnansweredSolicitationsOfThePreviousOne(): void
    {
        [$unanswered, $declined] = $this->request->launchWave([new User('A', 'A'), new User('B', 'B')], [Channel::Notification]);
        $declined->respond(false);

        $this->request->launchWave([new User('C', 'C')], [Channel::Notification, Channel::Sms]);

        self::assertSame(2, $this->request->getWave());
        self::assertSame(SolicitationStatus::Expired, $unanswered->getStatus());
        self::assertSame(SolicitationStatus::Declined, $declined->getStatus(), 'Une réponse donnée ne change plus.');
        self::assertCount(3, $this->request->getSolicitations());
    }

    public function testFirstAcceptanceFillsTheRequest(): void
    {
        $first = new User('A', 'Premier');
        [$accepted, $other] = $this->request->launchWave([$first, new User('B', 'B')], [Channel::Notification]);

        $accepted->respond(true);

        self::assertSame(SolicitationStatus::Accepted, $accepted->getStatus());
        self::assertNotNull($accepted->getRespondedAt());
        self::assertSame(ReplacementStatus::Filled, $this->request->getStatus());
        self::assertSame($first, $this->request->getReplacement());
        self::assertNotNull($this->request->getFilledAt());
        self::assertFalse($this->request->isOpen());
        self::assertSame(AssignmentStatus::Replaced, $this->withdrawn->getStatus());
        self::assertSame(SolicitationStatus::FilledByOther, $other->getStatus());
    }

    public function testDeclineKeepsTheRequestInProgress(): void
    {
        [$solicitation] = $this->request->launchWave([new User('A', 'A')], [Channel::Email]);

        $solicitation->respond(false);

        self::assertSame(SolicitationStatus::Declined, $solicitation->getStatus());
        self::assertSame(ReplacementStatus::InProgress, $this->request->getStatus());
        self::assertNull($this->request->getReplacement());
    }

    public function testASolicitationCanOnlyBeAnsweredOnce(): void
    {
        [$solicitation] = $this->request->launchWave([new User('A', 'A')], [Channel::Email]);
        $solicitation->respond(false);

        $this->expectException(\DomainException::class);
        $solicitation->respond(true);
    }

    public function testALateAcceptanceAfterTheRequestWasFilledIsRefused(): void
    {
        [$first, $late] = $this->request->launchWave([new User('A', 'A'), new User('B', 'B')], [Channel::Email]);
        $first->respond(true);

        $this->expectException(\DomainException::class);
        $late->respond(true);
    }

    public function testEscalationStopsWavesButStillAllowsAManualFill(): void
    {
        $this->request->escalate();

        self::assertSame(ReplacementStatus::Escalated, $this->request->getStatus());
        self::assertTrue($this->request->isOpen());

        $replacement = new User('Responsable', 'Trouvé');
        $this->request->fill($replacement);
        self::assertSame(ReplacementStatus::Filled, $this->request->getStatus());
        self::assertSame($replacement, $this->request->getReplacement());
    }

    public function testNoWaveAfterEscalation(): void
    {
        $this->request->escalate();

        $this->expectException(\DomainException::class);
        $this->request->launchWave([new User('A', 'A')], [Channel::Email]);
    }

    public function testEscalateRequiresARequestInProgress(): void
    {
        $this->request->abandon();

        $this->expectException(\DomainException::class);
        $this->request->escalate();
    }

    public function testAbandon(): void
    {
        $this->request->abandon();

        self::assertSame(ReplacementStatus::Abandoned, $this->request->getStatus());
        self::assertFalse($this->request->isOpen());
    }

    public function testAFilledRequestCannotBeAbandoned(): void
    {
        $this->request->fill(new User('A', 'A'));

        $this->expectException(\DomainException::class);
        $this->request->abandon();
    }

    public function testAFilledRequestCannotBeFilledTwice(): void
    {
        $this->request->fill(new User('A', 'A'));

        $this->expectException(\DomainException::class);
        $this->request->fill(new User('B', 'B'));
    }

    public function testFillRequiresTheTriggeringAssignmentToBeWithdrawnAndLeavesTheRequestUntouched(): void
    {
        $assignment = new Assignment($this->withdrawn->getShift(), new User('Pas', 'Désisté'), Assignment::SOURCE_REGISTRATION, AssignmentStatus::Confirmed);
        $request = new ReplacementRequest($assignment);

        try {
            $request->fill(new User('A', 'A'));
            self::fail('Une DomainException était attendue.');
        } catch (\DomainException) {
        }

        self::assertSame(ReplacementStatus::InProgress, $request->getStatus(), 'Un échec ne doit pas laisser la demande « pourvue ».');
        self::assertNull($request->getReplacement());
        self::assertNull($request->getFilledAt());
    }

    public function testEscalationExpiresPendingSolicitations(): void
    {
        [$solicitation] = $this->request->launchWave([new User('A', 'A')], [Channel::Email]);

        $this->request->escalate();

        self::assertSame(SolicitationStatus::Expired, $solicitation->getStatus(), 'Plus aucune sollicitation automatique après escalade.');
    }

    public function testAbandonExpiresPendingSolicitations(): void
    {
        [$solicitation] = $this->request->launchWave([new User('A', 'A')], [Channel::Email]);

        $this->request->abandon();

        self::assertSame(SolicitationStatus::Expired, $solicitation->getStatus());
    }

    public function testAcceptingAfterTheRequestFailedLeavesTheSolicitationUnanswered(): void
    {
        $solicitation = new Solicitation($this->request, new User('A', 'A'), 1, [Channel::Email]);
        $this->request->abandon();

        try {
            $solicitation->respond(true);
            self::fail('Une DomainException était attendue.');
        } catch (\DomainException) {
        }

        self::assertNotSame(SolicitationStatus::Accepted, $solicitation->getStatus(), 'Une acceptation refusée ne doit pas apparaître comme acceptée.');
    }

    public function testSolicitationExpiryAndFilledByOtherAreTerminal(): void
    {
        $solicitation = new Solicitation($this->request, new User('A', 'A'), 1, [Channel::Sms]);
        $solicitation->expire();

        self::assertSame(SolicitationStatus::Expired, $solicitation->getStatus());

        $this->expectException(\DomainException::class);
        $solicitation->respond(true);
    }
}
