<?php

namespace App\Tests\Unit\Entity;

use App\Entity\Event;
use App\Entity\Organization;
use App\Entity\Skill;
use App\Entity\Team;
use App\Enum\EventStatus;
use App\Enum\RegistrationMode;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class EventTest extends TestCase
{
    private Organization $organization;

    protected function setUp(): void
    {
        $this->organization = new Organization('Festival', 'association');
    }

    public function testNewEventIsADraftWithOpenRegistration(): void
    {
        $event = $this->createEvent();

        self::assertSame(EventStatus::Draft, $event->getStatus());
        self::assertSame(RegistrationMode::Open, $event->getRegistrationMode());
        self::assertSame($this->organization, $event->getOrganization());
        self::assertCount(0, $event->getShifts());
    }

    public function testEndMustBeAfterStart(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        new Event($this->organization, 'Fête', new \DateTimeImmutable('2027-06-01 18:00'), new \DateTimeImmutable('2027-06-01 10:00'));
    }

    public function testEndEqualToStartIsRejected(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        $at = new \DateTimeImmutable('2027-06-01 10:00');
        new Event($this->organization, 'Fête', $at, $at);
    }

    /** @return iterable<string, array{list<EventStatus>}> */
    public static function allowedPaths(): iterable
    {
        yield 'brouillon → publié' => [[EventStatus::Published]];
        yield 'brouillon → annulé' => [[EventStatus::Cancelled]];
        yield 'publié → brouillon' => [[EventStatus::Published, EventStatus::Draft]];
        yield 'publié → en cours → clos' => [[EventStatus::Published, EventStatus::Ongoing, EventStatus::Closed]];
        yield 'publié → annulé' => [[EventStatus::Published, EventStatus::Cancelled]];
        yield 'en cours → annulé' => [[EventStatus::Published, EventStatus::Ongoing, EventStatus::Cancelled]];
    }

    /** @param list<EventStatus> $path */
    #[DataProvider('allowedPaths')]
    public function testAllowedStatusTransitions(array $path): void
    {
        $event = $this->createEvent();

        foreach ($path as $status) {
            $event->changeStatus($status);
        }

        self::assertSame(end($path), $event->getStatus());
    }

    /** @return iterable<string, array{list<EventStatus>, EventStatus}> */
    public static function forbiddenTransitions(): iterable
    {
        yield 'brouillon → en cours' => [[], EventStatus::Ongoing];
        yield 'brouillon → clos' => [[], EventStatus::Closed];
        yield 'publié → clos sans passer par en cours' => [[EventStatus::Published], EventStatus::Closed];
        yield 'en cours → publié' => [[EventStatus::Published, EventStatus::Ongoing], EventStatus::Published];
        yield 'clos → en cours' => [[EventStatus::Published, EventStatus::Ongoing, EventStatus::Closed], EventStatus::Ongoing];
        yield 'annulé → publié' => [[EventStatus::Cancelled], EventStatus::Published];
    }

    /** @param list<EventStatus> $path */
    #[DataProvider('forbiddenTransitions')]
    public function testForbiddenStatusTransitions(array $path, EventStatus $target): void
    {
        $event = $this->createEvent();
        foreach ($path as $status) {
            $event->changeStatus($status);
        }

        $this->expectException(\DomainException::class);
        $event->changeStatus($target);
    }

    public function testChangingToTheSameStatusIsANoOp(): void
    {
        $event = $this->createEvent();
        $event->changeStatus(EventStatus::Published);
        $event->changeStatus(EventStatus::Published);

        self::assertSame(EventStatus::Published, $event->getStatus());
    }

    public function testShiftsAreCreatedThroughTheEvent(): void
    {
        $event = $this->createEvent();
        $shift = $event->addShift(new Team($this->organization, 'Buvette'), 'Caisse', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 12:00'));

        self::assertSame($event, $shift->getEvent());
        self::assertCount(1, $event->getShifts());

        $event->removeShift($shift);
        self::assertCount(0, $event->getShifts());
    }

    public function testRemovingAnActionPointDetachesItsShifts(): void
    {
        $event = $this->createEvent();
        $point = $event->addActionPoint('Buvette', 43.83, 4.36);
        $shift = $event->addShift(new Team($this->organization, 'Buvette'), 'Caisse', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 12:00'))
            ->setActionPoint($point);

        $event->removeActionPoint($point);

        self::assertNull($shift->getActionPoint());
        self::assertCount(0, $event->getActionPoints());
    }

    public function testDuplicateCopiesShiftsAndPointsShiftedByNDaysAsADraft(): void
    {
        $team = new Team($this->organization, 'Accueil');
        $skill = new Skill($this->organization, 'PSC1');
        $event = $this->createEvent()
            ->setDescription('Description')
            ->setLocation('Nîmes')
            ->setRegistrationMode(RegistrationMode::ByProposal)
            ->setPerks(['Repas']);
        $event->changeStatus(EventStatus::Published);
        $event->addAttachment('plan.pdf', 1024);
        $point = $event->addActionPoint('Entrée', 43.8, 4.3);
        $event->addShift($team, 'Accueil', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 12:00'))
            ->setMinStaff(2)
            ->setMaxStaff(4)
            ->setAdultsOnly(true)
            ->setActionPoint($point)
            ->addRequiredSkill($skill);

        $copy = $event->duplicate(7);

        self::assertNotEquals($event->getId(), $copy->getId());
        self::assertSame(EventStatus::Draft, $copy->getStatus());
        self::assertEquals(new \DateTimeImmutable('2027-06-08 10:00'), $copy->getStart());
        self::assertEquals(new \DateTimeImmutable('2027-06-08 18:00'), $copy->getEnd());
        self::assertSame('Description', $copy->getDescription());
        self::assertSame('Nîmes', $copy->getLocation());
        self::assertSame(RegistrationMode::ByProposal, $copy->getRegistrationMode());
        self::assertSame(['Repas'], $copy->getPerks());
        self::assertCount(0, $copy->getAttachments(), 'Les documents ne sont pas copiés.');

        self::assertCount(1, $copy->getActionPoints());
        $copiedPoint = $copy->getActionPoints()->first();
        self::assertNotSame($point, $copiedPoint);

        self::assertCount(1, $copy->getShifts());
        $copiedShift = $copy->getShifts()->first();
        self::assertSame($copy, $copiedShift->getEvent());
        self::assertSame($team, $copiedShift->getTeam());
        self::assertEquals(new \DateTimeImmutable('2027-06-08 10:00'), $copiedShift->getStart());
        self::assertSame(2, $copiedShift->getMinStaff());
        self::assertSame(4, $copiedShift->getMaxStaff());
        self::assertTrue($copiedShift->isAdultsOnly());
        self::assertSame($copiedPoint, $copiedShift->getActionPoint(), 'Le créneau copié pointe vers le point copié.');
        self::assertSame([$skill], $copiedShift->getRequiredSkills()->toArray());
        self::assertCount(0, $copiedShift->getAssignments(), 'Les affectations ne sont pas copiées.');
    }

    public function testDuplicateWithNegativeOffset(): void
    {
        $copy = $this->createEvent()->duplicate(-1);

        self::assertEquals(new \DateTimeImmutable('2027-05-31 10:00'), $copy->getStart());
    }

    public function testPerksAreReindexed(): void
    {
        $event = $this->createEvent()->setPerks([3 => 'Repas', 7 => 'T-shirt']);

        self::assertSame(['Repas', 'T-shirt'], $event->getPerks());
    }

    private function createEvent(): Event
    {
        return new Event($this->organization, 'Fête', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 18:00'));
    }
}
