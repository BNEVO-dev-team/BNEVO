<?php

namespace App\Tests\Api;

use ApiPlatform\Test\ApiTestCase;
use ApiPlatform\Test\Client;
use App\Entity\Event;
use App\Entity\Organization;
use App\Entity\Shift;
use App\Entity\Team;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Contracts\HttpClient\ResponseInterface;

/**
 * Base des tests HTTP de l'API.
 *
 * Chaque test tourne dans une transaction annulée à la fin (dama/doctrine-test-bundle) :
 * la base de test reste vide d'un test à l'autre.
 */
abstract class BnevoApiTestCase extends ApiTestCase
{
    protected static ?bool $alwaysBootKernel = true;

    protected Client $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();
    }

    /** @param array<string, mixed> $json */
    protected function post(string $uri, array $json): ResponseInterface
    {
        return $this->client->request('POST', $uri, ['json' => $json]);
    }

    /** @param array<string, mixed> $json */
    protected function patch(string $uri, array $json): ResponseInterface
    {
        return $this->client->request('PATCH', $uri, [
            'json' => $json,
            'headers' => ['Content-Type' => 'application/merge-patch+json'],
        ]);
    }

    protected function get(string $uri): ResponseInterface
    {
        return $this->client->request('GET', $uri);
    }

    protected function delete(string $uri): ResponseInterface
    {
        return $this->client->request('DELETE', $uri);
    }

    /**
     * Messages de violation indexés par champ, pour des assertions lisibles.
     *
     * @return array<string, string>
     */
    protected function violations(ResponseInterface $response): array
    {
        $violations = [];
        foreach ($response->toArray(false)['violations'] ?? [] as $violation) {
            $violations[$violation['propertyPath']] = $violation['message'];
        }

        return $violations;
    }

    protected function em(): EntityManagerInterface
    {
        return static::getContainer()->get(EntityManagerInterface::class);
    }

    /**
     * @template T of object
     *
     * @param T $entity
     *
     * @return T
     */
    protected function save(object $entity, object ...$others): object
    {
        foreach ([$entity, ...$others] as $e) {
            $this->em()->persist($e);
        }
        $this->em()->flush();

        return $entity;
    }

    protected function iri(object $entity): string
    {
        return $this->getIriFromResource($entity);
    }

    // ---------------------------------------------------------------- Fabriques

    protected function createOrganization(string $name = 'Festival des Lumières'): Organization
    {
        return $this->save(new Organization($name, 'association'));
    }

    protected function createTeam(Organization $organization, string $name = 'Buvette'): Team
    {
        return $this->save(new Team($organization, $name));
    }

    protected function createEvent(Organization $organization, string $title = 'Fête de quartier'): Event
    {
        return $this->save(new Event($organization, $title, new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 18:00')));
    }

    protected function createShift(Event $event, Team $team): Shift
    {
        $shift = $event->addShift($team, 'Caisse', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 12:00'));

        return $this->save($shift);
    }

    protected function createUser(string $firstName = 'Camille', ?string $email = null): User
    {
        return $this->save((new User($firstName, 'Martin'))->setEmail($email));
    }
}
