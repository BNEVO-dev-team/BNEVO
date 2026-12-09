<?php

namespace App\Tests\Unit\Entity;

use App\Entity\Assignment;
use App\Entity\Event;
use App\Entity\Organization;
use App\Entity\Shift;
use App\Entity\Team;
use App\Entity\User;
use App\Enum\AssignmentStatus;
use App\Enum\WithdrawalReason;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class AssignmentTest extends TestCase
{
    private Shift $shift;
    private User $volunteer;

    protected function setUp(): void
    {
        $organization = new Organization('Festival', 'association');
        $event = new Event($organization, 'Fête', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 18:00'));
        $this->shift = $event->addShift(new Team($organization, 'Buvette'), 'Caisse', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 12:00'));
        $this->volunteer = new User('Camille', 'Martin');
    }

    public function testDefaultsToARegistration(): void
    {
        $assignment = new Assignment($this->shift, $this->volunteer);

        self::assertSame(AssignmentStatus::Registered, $assignment->getStatus());
        self::assertSame(Assignment::SOURCE_REGISTRATION, $assignment->getSource());
        self::assertNull($assignment->getConfirmedAt());
    }

    /** @return iterable<string, array{AssignmentStatus}> */
    public static function confirmableStatuses(): iterable
    {
        foreach ([AssignmentStatus::Proposed, AssignmentStatus::Registered, AssignmentStatus::AtRisk, AssignmentStatus::Pending] as $status) {
            yield $status->value => [$status];
        }
    }

    #[DataProvider('confirmableStatuses')]
    public function testConfirm(AssignmentStatus $from): void
    {
        $assignment = $this->assignment($from);
        $assignment->confirm();

        self::assertSame(AssignmentStatus::Confirmed, $assignment->getStatus());
        self::assertNotNull($assignment->getConfirmedAt());
    }

    /** @return iterable<string, array{AssignmentStatus}> */
    public static function nonConfirmableStatuses(): iterable
    {
        foreach ([AssignmentStatus::Confirmed, AssignmentStatus::Withdrawn, AssignmentStatus::Replaced, AssignmentStatus::Present, AssignmentStatus::Absent, AssignmentStatus::Waitlisted] as $status) {
            yield $status->value => [$status];
        }
    }

    #[DataProvider('nonConfirmableStatuses')]
    public function testConfirmIsRefused(AssignmentStatus $from): void
    {
        $this->expectException(\DomainException::class);

        $this->assignment($from)->confirm();
    }

    /** @return iterable<string, array{AssignmentStatus}> */
    public static function withdrawableStatuses(): iterable
    {
        foreach ([AssignmentStatus::Proposed, AssignmentStatus::Registered, AssignmentStatus::Confirmed, AssignmentStatus::AtRisk, AssignmentStatus::Waitlisted, AssignmentStatus::Pending] as $status) {
            yield $status->value => [$status];
        }
    }

    #[DataProvider('withdrawableStatuses')]
    public function testWithdraw(AssignmentStatus $from): void
    {
        $assignment = $this->assignment($from);
        $assignment->withdraw(WithdrawalReason::Transport, 'Train annulé');

        self::assertSame(AssignmentStatus::Withdrawn, $assignment->getStatus());
        self::assertSame(WithdrawalReason::Transport, $assignment->getReason());
        self::assertSame('Train annulé', $assignment->getReasonNote());
        self::assertNotNull($assignment->getWithdrawnAt());
    }

    /** @return iterable<string, array{AssignmentStatus}> */
    public static function nonWithdrawableStatuses(): iterable
    {
        foreach ([AssignmentStatus::Withdrawn, AssignmentStatus::Replaced, AssignmentStatus::Present, AssignmentStatus::Absent] as $status) {
            yield $status->value => [$status];
        }
    }

    #[DataProvider('nonWithdrawableStatuses')]
    public function testWithdrawIsRefused(AssignmentStatus $from): void
    {
        $this->expectException(\DomainException::class);

        $this->assignment($from)->withdraw(WithdrawalReason::Other);
    }

    /** @return iterable<string, array{AssignmentStatus}> */
    public static function checkInStatuses(): iterable
    {
        foreach ([AssignmentStatus::Confirmed, AssignmentStatus::Registered, AssignmentStatus::AtRisk, AssignmentStatus::Absent] as $status) {
            yield $status->value => [$status];
        }
    }

    #[DataProvider('checkInStatuses')]
    public function testCheckInMarksPresentAndRecordsParticipation(AssignmentStatus $from): void
    {
        $assignment = $this->assignment($from);
        $assignment->checkInOut(Assignment::CHECK_IN);

        self::assertSame(AssignmentStatus::Present, $assignment->getStatus());
        self::assertNotNull($assignment->getArrivedAt());
        self::assertEquals($assignment->getArrivedAt(), $this->volunteer->getLastParticipationAt());
    }

    /** @return iterable<string, array{AssignmentStatus}> */
    public static function nonCheckInStatuses(): iterable
    {
        foreach ([AssignmentStatus::Proposed, AssignmentStatus::Pending, AssignmentStatus::Waitlisted, AssignmentStatus::Withdrawn, AssignmentStatus::Replaced, AssignmentStatus::Present] as $status) {
            yield $status->value => [$status];
        }
    }

    #[DataProvider('nonCheckInStatuses')]
    public function testCheckInIsRefused(AssignmentStatus $from): void
    {
        $this->expectException(\DomainException::class);

        $this->assignment($from)->checkInOut(Assignment::CHECK_IN);
    }

    public function testCheckOutAfterCheckIn(): void
    {
        $assignment = $this->assignment(AssignmentStatus::Confirmed);
        $assignment->checkInOut(Assignment::CHECK_IN);
        $assignment->checkInOut(Assignment::CHECK_OUT);

        self::assertSame(AssignmentStatus::Present, $assignment->getStatus());
        self::assertNotNull($assignment->getDepartedAt());
        self::assertGreaterThanOrEqual($assignment->getArrivedAt(), $assignment->getDepartedAt());
    }

    public function testCheckOutRequiresPresence(): void
    {
        $this->expectException(\DomainException::class);

        $this->assignment(AssignmentStatus::Confirmed)->checkInOut(Assignment::CHECK_OUT);
    }

    public function testUnknownCheckDirectionIsRejected(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        $this->assignment(AssignmentStatus::Confirmed)->checkInOut('sideways');
    }

    public function testMarkAbsentWithJustification(): void
    {
        $assignment = $this->assignment(AssignmentStatus::AtRisk);
        $assignment->markAbsent('Malade');

        self::assertSame(AssignmentStatus::Absent, $assignment->getStatus());
        self::assertSame('Malade', $assignment->getAbsenceJustification());
    }

    public function testMarkAbsentIsRefusedOncePresent(): void
    {
        $this->expectException(\DomainException::class);

        $this->assignment(AssignmentStatus::Present)->markAbsent();
    }

    public function testMarkReplacedOnlyAfterWithdrawal(): void
    {
        $assignment = $this->assignment(AssignmentStatus::Confirmed);
        $assignment->withdraw(WithdrawalReason::Health);
        $assignment->markReplaced();

        self::assertSame(AssignmentStatus::Replaced, $assignment->getStatus());

        $this->expectException(\DomainException::class);
        $this->assignment(AssignmentStatus::Confirmed)->markReplaced();
    }

    private function assignment(AssignmentStatus $status): Assignment
    {
        return new Assignment($this->shift, $this->volunteer, Assignment::SOURCE_MANUAL, $status);
    }
}
