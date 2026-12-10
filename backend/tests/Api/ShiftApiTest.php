<?php

namespace App\Tests\Api;

use App\Entity\Shift;
use App\Entity\Skill;

final class ShiftApiTest extends BnevoApiTestCase
{
    public function testCreate(): void
    {
        $organization = $this->createOrganization();
        $event = $this->createEvent($organization);
        $team = $this->createTeam($organization);
        $skill = $this->save(new Skill($organization, 'PSC1'));
        $point = $event->addActionPoint('Buvette', 43.8, 4.3);
        $this->em()->flush();

        $this->post('/api/shifts', $this->payload($event, $team) + [
            'minStaff' => 2,
            'maxStaff' => 4,
            'adultsOnly' => true,
            'requiredSkills' => [$this->iri($skill)],
            'actionPoint' => $this->iri($point),
        ]);

        self::assertResponseStatusCodeSame(201);
        self::assertMatchesResourceItemJsonSchema(Shift::class);
        self::assertJsonContains([
            'event' => $this->iri($event),
            'team' => $this->iri($team),
            'position' => 'Caisse',
            'minStaff' => 2,
            'maxStaff' => 4,
            'adultsOnly' => true,
            'requiredSkills' => [$this->iri($skill)],
            'actionPoint' => $this->iri($point),
            'assignments' => [],
        ]);
    }

    public function testDefaultStaffIsOne(): void
    {
        $organization = $this->createOrganization();

        $this->post('/api/shifts', $this->payload($this->createEvent($organization), $this->createTeam($organization)));

        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['minStaff' => 1, 'maxStaff' => 1, 'adultsOnly' => false]);
    }

    public function testMaxStaffBelowMinStaffIsRejected(): void
    {
        $organization = $this->createOrganization();

        $response = $this->post('/api/shifts', $this->payload($this->createEvent($organization), $this->createTeam($organization)) + ['minStaff' => 3, 'maxStaff' => 2]);

        self::assertResponseStatusCodeSame(422);
        self::assertSame(['maxStaff' => "L'effectif maximum doit être au moins égal à l'effectif minimum."], $this->violations($response));
    }

    public function testStaffMustBePositive(): void
    {
        $organization = $this->createOrganization();

        $response = $this->post('/api/shifts', $this->payload($this->createEvent($organization), $this->createTeam($organization)) + ['minStaff' => 0, 'maxStaff' => 0]);

        self::assertResponseStatusCodeSame(422);
        self::assertArrayHasKey('minStaff', $this->violations($response));
        self::assertArrayHasKey('maxStaff', $this->violations($response));
    }

    public function testEndBeforeStartIsRejected(): void
    {
        $organization = $this->createOrganization();

        $this->post('/api/shifts', ['end' => '2027-06-01T09:00:00+02:00'] + $this->payload($this->createEvent($organization), $this->createTeam($organization)));

        self::assertResponseStatusCodeSame(422);
    }

    public function testBlankPositionIsRejected(): void
    {
        $organization = $this->createOrganization();

        $response = $this->post('/api/shifts', ['position' => ''] + $this->payload($this->createEvent($organization), $this->createTeam($organization)));

        self::assertResponseStatusCodeSame(422);
        self::assertArrayHasKey('position', $this->violations($response));
    }

    public function testPatchAndDelete(): void
    {
        $organization = $this->createOrganization();
        $shift = $this->createShift($this->createEvent($organization), $this->createTeam($organization));

        $this->patch($this->iri($shift), ['maxStaff' => 5, 'description' => 'Rendre la monnaie']);
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['maxStaff' => 5, 'description' => 'Rendre la monnaie']);

        $this->delete($this->iri($shift));
        self::assertResponseStatusCodeSame(204);
    }

    /** @return array<string, mixed> */
    private function payload(object $event, object $team): array
    {
        return [
            'event' => $this->iri($event),
            'team' => $this->iri($team),
            'position' => 'Caisse',
            'start' => '2027-06-01T10:00:00+02:00',
            'end' => '2027-06-01T12:00:00+02:00',
        ];
    }
}
