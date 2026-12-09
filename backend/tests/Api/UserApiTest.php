<?php

namespace App\Tests\Api;

use App\Entity\User;

final class UserApiTest extends BnevoApiTestCase
{
    public function testCreate(): void
    {
        $this->post('/api/users', ['firstName' => 'Camille', 'lastName' => 'Martin', 'email' => 'camille@example.org', 'mobile' => '+33612345678']);

        self::assertResponseStatusCodeSame(201);
        self::assertMatchesResourceItemJsonSchema(User::class);
        self::assertJsonContains([
            'firstName' => 'Camille',
            'email' => 'camille@example.org',
            'isAdult' => true,
            'deleted' => false,
            'availabilityByEvent' => [],
        ]);
        // API Platform omet les champs null : pas d'autorisation parentale = champ absent.
        self::assertArrayNotHasKey('parentalConsent', $this->client->getResponse()->toArray());
    }

    public function testDuplicatesFromGettersAreNotExposed(): void
    {
        $data = $this->get($this->iri($this->createUser()))->toArray();

        self::assertArrayHasKey('isAdult', $data);
        self::assertArrayNotHasKey('adult', $data);
    }

    public function testValidation(): void
    {
        $response = $this->post('/api/users', ['firstName' => '', 'lastName' => 'Martin', 'email' => 'pas-un-email', 'mobile' => 'abc']);

        self::assertResponseStatusCodeSame(422);
        self::assertSame(['firstName', 'email', 'mobile'], array_keys($this->violations($response)));
    }

    public function testEmailMustBeUniqueWithAReadableMessage(): void
    {
        $this->createUser('Camille', 'camille@example.org');

        $response = $this->post('/api/users', ['firstName' => 'Autre', 'lastName' => 'Personne', 'email' => 'camille@example.org']);

        self::assertResponseStatusCodeSame(422);
        self::assertSame(['email' => 'Un compte existe déjà avec cet email.'], $this->violations($response));
        self::assertStringNotContainsString('SQLSTATE', $response->getContent(false), 'Pas de fuite SQL.');
    }

    public function testSeveralUsersWithoutEmail(): void
    {
        $this->post('/api/users', ['firstName' => 'A', 'lastName' => 'A', 'mobile' => '0611111111']);
        $this->post('/api/users', ['firstName' => 'B', 'lastName' => 'B', 'mobile' => '0622222222']);

        self::assertResponseStatusCodeSame(201);
    }

    public function testMinorWithParentalConsent(): void
    {
        $user = $this->createUser();

        $this->patch($this->iri($user), [
            'isAdult' => false,
            'parentalConsent' => ['status' => 'pending', 'fileName' => 'autorisation.pdf'],
        ]);

        self::assertResponseIsSuccessful();
        self::assertJsonContains(['isAdult' => false, 'parentalConsent' => ['status' => 'pending', 'fileName' => 'autorisation.pdf']]);
    }

    public function testDeletedFlagIsReadOnly(): void
    {
        $user = $this->createUser();

        $this->patch($this->iri($user), ['deleted' => true, 'createdAt' => '2000-01-01T00:00:00+00:00']);

        self::assertResponseIsSuccessful();
        self::assertJsonContains(['deleted' => false]);
        self::assertStringNotContainsString('2000-01-01', $this->client->getResponse()->getContent());
    }

    public function testDeleteIsNotExposed(): void
    {
        $this->delete($this->iri($this->createUser()));

        self::assertResponseStatusCodeSame(405);
    }
}
