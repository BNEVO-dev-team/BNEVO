<?php

namespace App\Tests\Api;

use App\Entity\LoginLink;
use App\Entity\Session;
use App\Enum\Role;
use Symfony\Component\Mime\Email;

/**
 * Connexion sans mot de passe : lien magique, puis jeton de session (EF-03).
 */
final class AuthApiTest extends BnevoApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->logout();
    }

    public function testApiRequiresAuthentication(): void
    {
        $this->get('/api/organizations');

        self::assertResponseStatusCodeSame(401);
        self::assertResponseHeaderSame('WWW-Authenticate', 'Bearer');
    }

    public function testDocumentationIsPublic(): void
    {
        $this->client->request('GET', '/api/docs', ['headers' => ['Accept' => 'application/vnd.openapi+json']]);

        self::assertResponseIsSuccessful();
    }

    public function testInvalidTokenIsRejected(): void
    {
        $this->client->setDefaultOptions(self::clientOptions(['auth_bearer' => str_repeat('a', 64)]));
        $this->get('/api/organizations');

        self::assertResponseStatusCodeSame(401);
    }

    public function testFullLoginFlowByEmail(): void
    {
        $user = $this->createUser('Camille', 'Camille.Martin@example.org');
        $this->join($user, $this->createOrganization(), Role::Volunteer);

        // 1. Demande du lien : l'email est retrouvé sans tenir compte de la casse.
        $this->post('/api/auth/login-link', ['identifier' => ' camille.martin@EXAMPLE.org ']);
        self::assertResponseStatusCodeSame(202);
        self::assertResponseHeaderSame('Cache-Control', 'no-store, private');
        self::assertEmailCount(1);

        $email = self::getMailerMessage();
        self::assertInstanceOf(Email::class, $email);
        self::assertEmailAddressContains($email, 'To', 'camille.martin@example.org');
        self::assertSame(1, preg_match('#/connexion/lien/([0-9a-f]{64})#', (string) $email->getTextBody(), $match));
        $plainToken = $match[1];

        // Le jeton n'est pas stocké en clair.
        self::assertNull($this->em()->getRepository(LoginLink::class)->find($plainToken));

        // 2. Échange contre une session.
        $response = $this->post('/api/auth/session', ['token' => $plainToken]);
        self::assertResponseStatusCodeSame(201);
        $data = $response->toArray();
        self::assertMatchesRegularExpression('/^[0-9a-f]{64}$/', $data['token']);
        self::assertSame($this->iri($user), $data['user']);
        self::assertCount(1, $data['memberships']);
        self::assertSame('volunteer', $data['memberships'][0]['role']);
        self::assertSame($data['memberships'][0]['membership'], $data['activeMembership']);
        self::assertNull($this->em()->getRepository(Session::class)->findOneBy(['tokenHash' => $data['token']]), 'Jeton de session stocké haché.');

        // 3. Appels authentifiés.
        $this->client->setDefaultOptions(self::clientOptions(['auth_bearer' => $data['token']]));
        $this->get('/api/auth/me');
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['user' => $this->iri($user), 'firstName' => 'Camille']);

        // 4. Déconnexion : le jeton ne sert plus.
        $this->client->request('POST', '/api/auth/logout');
        self::assertResponseStatusCodeSame(204);
        $this->get('/api/auth/me');
        self::assertResponseStatusCodeSame(401);
    }

    public function testUnknownAccountGetsTheSameAnswer(): void
    {
        $this->createUser('Camille', 'camille@example.org');

        $unknown = $this->post('/api/auth/login-link', ['identifier' => 'personne@example.org'])->toArray();
        self::assertResponseStatusCodeSame(202);
        self::assertEmailCount(0, message: 'Aucun email pour un compte inconnu.');

        $known = $this->post('/api/auth/login-link', ['identifier' => 'camille@example.org'])->toArray();
        self::assertResponseStatusCodeSame(202);
        self::assertSame($known, $unknown, 'Pas d\'énumération des comptes.');
    }

    public function testLoginLinkByMobile(): void
    {
        $user = $this->save($this->createUser()->setMobile('+33 6 12 34 56 78'));

        $this->post('/api/auth/login-link', ['identifier' => '+33612345678']);

        self::assertResponseStatusCodeSame(202);
        self::assertSame(1, $this->em()->getRepository(LoginLink::class)->count(['user' => $this->managed($user)]));
    }

    public function testDeletedAccountGetsNoLink(): void
    {
        $user = $this->createUser('Camille', 'camille@example.org');
        $user->deleteAccount();
        $this->save($user);

        $this->post('/api/auth/login-link', ['identifier' => 'camille@example.org']);

        self::assertResponseStatusCodeSame(202);
        self::assertSame(0, $this->em()->getRepository(LoginLink::class)->count([]));
    }

    public function testLinkIsSingleUse(): void
    {
        $link = $this->save(new LoginLink($this->createUser()));

        $this->post('/api/auth/session', ['token' => $link->getPlainToken()]);
        self::assertResponseStatusCodeSame(201);

        $this->post('/api/auth/session', ['token' => $link->getPlainToken()]);
        self::assertResponseStatusCodeSame(401);
        self::assertJsonContains(['error' => 'utilise']);
    }

    public function testExpiredLinkIsRejected(): void
    {
        $link = $this->save(new LoginLink($this->createUser(), new \DateTimeImmutable('-1 minute')));

        $this->post('/api/auth/session', ['token' => $link->getPlainToken()]);

        self::assertResponseStatusCodeSame(401);
        self::assertJsonContains(['error' => 'expire']);
    }

    public function testUnknownLinkIsRejected(): void
    {
        $this->post('/api/auth/session', ['token' => str_repeat('0', 64)]);

        self::assertResponseStatusCodeSame(401);
        self::assertJsonContains(['error' => 'introuvable']);
    }

    public function testExpiredSessionIsRejected(): void
    {
        $session = $this->save(new Session($this->createUser(), null, new \DateTimeImmutable('-1 second')));

        $this->client->setDefaultOptions(self::clientOptions(['auth_bearer' => $session->getPlainToken()]));
        $this->get('/api/auth/me');

        self::assertResponseStatusCodeSame(401);
    }

    public function testDeletedAccountSessionIsRejected(): void
    {
        $user = $this->createUser();
        $this->loginAs($user);
        $user = $this->managed($user);
        $user->deleteAccount();
        $this->save($user);

        $this->get('/api/auth/me');

        self::assertResponseStatusCodeSame(401);
    }

    public function testLoginLinkRequestsAreRateLimitedPerAccount(): void
    {
        $this->createUser('Camille', 'camille@example.org');

        for ($i = 0; $i < 3; ++$i) {
            $this->post('/api/auth/login-link', ['identifier' => 'camille@example.org']);
            self::assertResponseStatusCodeSame(202);
        }

        $this->post('/api/auth/login-link', ['identifier' => 'CAMILLE@example.org']);
        self::assertResponseStatusCodeSame(429);
        self::assertResponseHasHeader('Retry-After');
    }

    public function testSessionCanOnlySwitchToOwnMembership(): void
    {
        $user = $this->createUser();
        $first = $this->join($user, $this->createOrganization('Asso A'));
        $second = $this->join($user, $this->createOrganization('Asso B'), Role::Observer);
        $foreign = $this->join($this->createUser('Autre'), $this->createOrganization('Asso C'));
        $this->loginAs($user, $first);

        $this->client->request('PATCH', '/api/auth/session', ['json' => ['membership' => (string) $second->getId()]]);
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['activeMembership' => $this->iri($second)]);

        $this->client->request('PATCH', '/api/auth/session', ['json' => ['membership' => (string) $foreign->getId()]]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testSessionPayloadIsValidated(): void
    {
        $this->post('/api/auth/session', ['token' => '']);

        self::assertResponseStatusCodeSame(422);
    }
}
