<?php

namespace App\Tests\Api;

use App\Entity\Device;

final class AvailabilityApiTest extends BnevoApiTestCase
{
    public function testRecurringSlot(): void
    {
        $user = $this->createUser();

        $response = $this->post('/api/recurring_slots', ['user' => $this->iri($user), 'weekday' => 6, 'start' => '09:00', 'end' => '18:00']);

        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['weekday' => 6, 'start' => '09:00', 'end' => '18:00']);

        $this->patch($response->toArray()['@id'], ['end' => '12:30']);
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['end' => '12:30']);
    }

    public function testRecurringSlotEndMustBeAfterStart(): void
    {
        $response = $this->post('/api/recurring_slots', ['user' => $this->iri($this->createUser()), 'weekday' => 1, 'start' => '18:00', 'end' => '09:00']);

        self::assertResponseStatusCodeSame(422);
        self::assertSame(['end' => 'La fin de la plage doit être après son début.'], $this->violations($response));
    }

    public function testRecurringSlotTimeFormat(): void
    {
        $user = $this->iri($this->createUser());

        $response = $this->post('/api/recurring_slots', ['user' => $user, 'weekday' => 1, 'start' => '9h', 'end' => '12:00']);
        self::assertResponseStatusCodeSame(422);
        self::assertSame('Heure attendue au format HH:MM.', $this->violations($response)['start'] ?? null);

        $response = $this->post('/api/recurring_slots', ['user' => $user, 'weekday' => 1, 'start' => '08:00', 'end' => '24:00']);
        self::assertResponseStatusCodeSame(422);
        self::assertSame(['end' => 'Heure attendue au format HH:MM.'], $this->violations($response));
    }

    public function testRecurringSlotWeekdayOutOfRange(): void
    {
        $this->post('/api/recurring_slots', ['user' => $this->iri($this->createUser()), 'weekday' => 7, 'start' => '09:00', 'end' => '12:00']);

        self::assertResponseStatusCodeSame(422);
        self::assertJsonContains(['detail' => 'Le jour doit être compris entre 0 (dimanche) et 6 (samedi).']);
    }

    public function testRecurringSlotWeekdayOutOfRangeOnPatch(): void
    {
        $response = $this->post('/api/recurring_slots', ['user' => $this->iri($this->createUser()), 'weekday' => 1, 'start' => '09:00', 'end' => '12:00']);

        $this->patch($response->toArray()['@id'], ['weekday' => -1]);

        self::assertResponseStatusCodeSame(422);
    }

    public function testAvailabilityException(): void
    {
        $response = $this->post('/api/availability_exceptions', ['user' => $this->iri($this->createUser()), 'date' => '2027-12-24', 'note' => 'Réveillon']);

        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['note' => 'Réveillon']);
        self::assertStringStartsWith('2027-12-24', $response->toArray()['date']);

        $this->delete($response->toArray()['@id']);
        self::assertResponseStatusCodeSame(204);
    }

    public function testAvailabilityByEventOnTheUser(): void
    {
        $user = $this->createUser();

        $this->patch($this->iri($user), ['availabilityByEvent' => ['event-1' => ['shift-1', 'shift-2']]]);

        self::assertResponseIsSuccessful();
        self::assertJsonContains(['availabilityByEvent' => ['event-1' => ['shift-1', 'shift-2']]]);
    }

    public function testDevicesCanBeListedAndRemovedButNotCreated(): void
    {
        $device = $this->save(new Device($this->createUser(), 'Chrome · Android'));

        $data = $this->get($this->iri($device))->toArray();
        self::assertSame('Chrome · Android', $data['label']);
        self::assertFalse($data['isCurrent']);
        self::assertArrayNotHasKey('current', $data);

        $this->post('/api/devices', ['label' => 'Pirate']);
        self::assertResponseStatusCodeSame(405);

        $this->delete($this->iri($device));
        self::assertResponseStatusCodeSame(204);
    }
}
