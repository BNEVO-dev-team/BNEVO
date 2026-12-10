<?php

namespace App\Tests\Api;

use App\Entity\Event;
use App\Entity\Shift;

final class EventApiTest extends BnevoApiTestCase
{
    public function testCreateAsDraft(): void
    {
        $organization = $this->createOrganization();

        $this->post('/api/events', [
            'organization' => $this->iri($organization),
            'title' => 'Fête de quartier',
            'start' => '2027-06-01T10:00:00+02:00',
            'end' => '2027-06-01T18:00:00+02:00',
            'registrationMode' => 'by_proposal',
            'perks' => ['Repas offert'],
        ]);

        self::assertResponseStatusCodeSame(201);
        self::assertMatchesResourceItemJsonSchema(Event::class);
        self::assertJsonContains([
            'organization' => $this->iri($organization),
            'status' => 'draft',
            'registrationMode' => 'by_proposal',
            'perks' => ['Repas offert'],
            'shifts' => [],
        ]);
    }

    public function testStatusCannotBeSetOnCreation(): void
    {
        $organization = $this->createOrganization();

        $this->post('/api/events', [
            'organization' => $this->iri($organization),
            'title' => 'Fête',
            'start' => '2027-06-01T10:00:00+02:00',
            'end' => '2027-06-01T18:00:00+02:00',
            'status' => 'closed',
        ]);

        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['status' => 'draft']);
    }

    public function testEndBeforeStartIsRejected(): void
    {
        $organization = $this->createOrganization();

        $this->post('/api/events', [
            'organization' => $this->iri($organization),
            'title' => 'Fête',
            'start' => '2027-06-01T18:00:00+02:00',
            'end' => '2027-06-01T10:00:00+02:00',
        ]);

        self::assertResponseStatusCodeSame(422);
        self::assertJsonContains(['detail' => "La fin de l'événement doit être postérieure à son début."]);
    }

    public function testPatchKeepingEndBeforeStartIsRejected(): void
    {
        $event = $this->createEvent($this->createOrganization());

        $response = $this->patch($this->iri($event), ['end' => '2027-06-01T09:00:00+02:00']);

        self::assertResponseStatusCodeSame(422);
        self::assertArrayHasKey('end', $this->violations($response));
    }

    public function testMissingTitleIsRejected(): void
    {
        $organization = $this->createOrganization();

        $this->post('/api/events', [
            'organization' => $this->iri($organization),
            'start' => '2027-06-01T10:00:00+02:00',
            'end' => '2027-06-01T18:00:00+02:00',
        ]);

        self::assertResponseStatusCodeSame(400);
    }

    public function testPatchIgnoresStatusAndOrganization(): void
    {
        $organization = $this->createOrganization();
        $other = $this->createOrganization('Autre');
        $event = $this->createEvent($organization);

        $this->patch($this->iri($event), ['title' => 'Nouveau titre', 'status' => 'closed', 'organization' => $this->iri($other)]);

        self::assertResponseIsSuccessful();
        self::assertJsonContains(['title' => 'Nouveau titre', 'status' => 'draft', 'organization' => $this->iri($organization)]);
    }

    public function testDeleteRemovesShiftsActionPointsAndAttachments(): void
    {
        $organization = $this->createOrganization();
        $event = $this->createEvent($organization);
        $this->createShift($event, $this->createTeam($organization));
        $event->addActionPoint('Entrée', 43.8, 4.3);
        $event->addAttachment('plan.pdf', 1024);
        $this->em()->flush();
        $eventIri = $this->iri($event);

        $this->delete($eventIri);

        self::assertResponseStatusCodeSame(204);
        $this->get($eventIri);
        self::assertResponseStatusCodeSame(404);
        self::assertSame(0, $this->em()->getRepository(Shift::class)->count([]));
    }

    public function testShiftsAreListedInStartOrder(): void
    {
        $organization = $this->createOrganization();
        $team = $this->createTeam($organization);
        $event = $this->createEvent($organization);
        $late = $event->addShift($team, 'Rangement', new \DateTimeImmutable('2027-06-01 16:00'), new \DateTimeImmutable('2027-06-01 18:00'));
        $early = $event->addShift($team, 'Montage', new \DateTimeImmutable('2027-06-01 08:00'), new \DateTimeImmutable('2027-06-01 10:00'));
        $this->em()->flush();
        $this->em()->clear();

        $data = $this->get($this->iri($event))->toArray();

        self::assertSame([$this->iri($early), $this->iri($late)], $data['shifts']);
    }
}
