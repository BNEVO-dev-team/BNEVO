<?php

namespace App\Tests\Api;

use ApiPlatform\Test\ApiTestCase;
use ApiPlatform\Test\Client;
use App\Entity\Event;
use App\Entity\Membership;
use App\Entity\Organization;
use App\Entity\Session;
use App\Entity\Shift;
use App\Entity\Team;
use App\Entity\User;
use App\Enum\Role;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Contracts\HttpClient\ResponseInterface;

/**
 * Base des tests HTTP de l'API.
 *
 * Chaque test tourne dans une transaction annulée à la fin (dama/doctrine-test-bundle) :
 * la base de test reste vide d'un test à l'autre.
 *
 * Chaque test est connecté par défaut en tant que $this->me, organisateur des organisations
 * créées avec createOrganization(). loginAs() change d'utilisateur, logout() retire le jeton.
 */
abstract class BnevoApiTestCase extends ApiTestCase
{
    protected static ?bool $alwaysBootKernel = true;

    protected Client $client;

    /** Utilisateur connecté par défaut. */
    protected User $me;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $this->me = $this->createUser('Moi', 'moi@test.local');
        $this->loginAs($this->me);
    }

    /** Ouvre une session pour cet utilisateur et envoie son jeton à chaque requête suivante. */
    protected function loginAs(User $user, ?Membership $membership = null): Session
    {
        $session = $this->save(new Session($this->managed($user), null !== $membership ? $this->managed($membership) : null));
        $this->client->setDefaultOptions(self::clientOptions(['auth_bearer' => $session->getPlainToken()]));

        return $session;
    }

    /** Les requêtes suivantes partent sans jeton. */
    protected function logout(): void
    {
        $this->client->setDefaultOptions(self::clientOptions([]));
    }

    /**
     * Options par défaut du client : remplacer celles de createClient() efface le Content-Type JSON-LD,
     * on le remet.
     *
     * @param array<string, mixed> $options
     *
     * @return array<string, mixed>
     */
    protected static function clientOptions(array $options): array
    {
        return $options + ['headers' => ['Content-Type' => 'application/ld+json']];
    }

    protected function join(User $user, Organization $organization, Role $role = Role::Volunteer, ?Team $team = null): Membership
    {
        return $this->save(new Membership($this->managed($user), $this->managed($organization), $role, null !== $team ? $this->managed($team) : null));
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

    /**
     * Version gérée par le gestionnaire d'entités courant : le noyau redémarre à chaque requête,
     * les entités créées avant une requête sont alors détachées.
     *
     * @template T of object
     *
     * @param T $entity
     *
     * @return T
     */
    protected function managed(object $entity): object
    {
        $em = $this->em();

        return $em->contains($entity) ? $entity : $em->find($entity::class, $entity->getId());
    }

    protected function iri(object $entity): string
    {
        return $this->getIriFromResource($entity);
    }

    // ---------------------------------------------------------------- Fabriques

    protected function createOrganization(string $name = 'Festival des Lumières'): Organization
    {
        $organization = $this->save(new Organization($name, 'association'));
        $this->join($this->me, $organization, Role::Organizer);

        return $organization;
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
