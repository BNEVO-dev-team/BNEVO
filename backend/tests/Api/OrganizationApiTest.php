<?php

namespace App\Tests\Api;

use App\Entity\Organization;

final class OrganizationApiTest extends BnevoApiTestCase
{
    public function testCreateWithDefaults(): void
    {
        $response = $this->post('/api/organizations', ['name' => 'Festival des Lumières', 'type' => 'association']);

        self::assertResponseStatusCodeSame(201);
        self::assertMatchesResourceItemJsonSchema(Organization::class);
        self::assertJsonContains([
            '@type' => 'Organization',
            'name' => 'Festival des Lumières',
            'type' => 'association',
            'retentionMonths' => 36,
            'premium' => false,
            'subscription' => ['tier' => 'discovery', 'maxActiveVolunteers' => 0, 'monthlySmsQuota' => 0, 'smsUsedThisMonth' => 0],
        ]);
        self::assertMatchesRegularExpression('#^/api/organizations/[0-9a-f-]{36}$#', $response->toArray()['@id']);
    }

    public function testValidation(): void
    {
        $response = $this->post('/api/organizations', ['name' => '', 'type' => 'entreprise', 'siren' => '12345', 'retentionMonths' => 0]);

        self::assertResponseStatusCodeSame(422);
        self::assertSame(['name', 'type', 'siren', 'retentionMonths'], array_keys($this->violations($response)));
        self::assertSame('Le SIREN comporte 9 chiffres.', $this->violations($response)['siren']);
    }

    public function testValidSiren(): void
    {
        $this->post('/api/organizations', ['name' => 'Mairie', 'type' => 'collectivite', 'siren' => '213000000']);

        self::assertResponseStatusCodeSame(201);
    }

    public function testPatchUpdatesFieldsButNotTheSubscription(): void
    {
        $organization = $this->createOrganization();

        $this->patch($this->iri($organization), [
            'name' => 'Nouveau nom',
            'privacyNotice' => 'Vos données servent à organiser les événements.',
            'subscription' => ['tier' => 'premium', 'maxActiveVolunteers' => 999],
            'premium' => true,
        ]);

        self::assertResponseIsSuccessful();
        self::assertJsonContains([
            'name' => 'Nouveau nom',
            'privacyNotice' => 'Vos données servent à organiser les événements.',
            'subscription' => ['tier' => 'discovery', 'maxActiveVolunteers' => 0],
            'premium' => false,
        ]);
    }

    public function testCollection(): void
    {
        $this->createOrganization('A');
        $this->createOrganization('B');

        $this->get('/api/organizations');

        self::assertResponseIsSuccessful();
        self::assertMatchesResourceCollectionJsonSchema(Organization::class);
        self::assertJsonContains(['totalItems' => 2]);
    }

    public function testRelationsAreExposedAsIris(): void
    {
        $organization = $this->createOrganization();
        $team = $this->createTeam($organization);
        $this->em()->clear();

        $data = $this->get('/api/organizations/'.$organization->getId())->toArray();

        self::assertSame([$this->iri($team)], $data['teams']);
    }

    public function testDeleteIsNotExposed(): void
    {
        $organization = $this->createOrganization();

        $this->delete($this->iri($organization));

        self::assertResponseStatusCodeSame(405);
    }

    public function testUnknownOrganizationIs404(): void
    {
        $this->get('/api/organizations/01900000-0000-7000-8000-000000000000');

        self::assertResponseStatusCodeSame(404);
    }
}
