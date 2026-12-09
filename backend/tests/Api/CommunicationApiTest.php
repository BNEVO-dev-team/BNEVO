<?php

namespace App\Tests\Api;

use App\Entity\AuditEntry;
use App\Entity\Message;
use App\Entity\Notification;
use App\Enum\NotificationType;

/**
 * Invitations, chat, notifications, satisfaction, audit.
 */
final class CommunicationApiTest extends BnevoApiTestCase
{
    public function testInvitationLinkCodeIsGeneratedByTheServer(): void
    {
        $organization = $this->createOrganization();

        $response = $this->post('/api/invitation_links', [
            'organization' => $this->iri($organization),
            'label' => 'Affiche mairie',
            'expiresAt' => '2027-01-31T23:59:00+01:00',
            'code' => 'choisi-par-le-client',
            'uses' => 99,
            'revoked' => true,
        ]);

        self::assertResponseStatusCodeSame(201);
        $data = $response->toArray();
        self::assertMatchesRegularExpression('/^[0-9a-f]{16}$/', $data['code']);
        self::assertSame(0, $data['uses']);
        self::assertFalse($data['revoked']);
        self::assertTrue($data['usable']);
        self::assertFalse($data['approvalRequired']);
    }

    public function testInvitationLinkValidation(): void
    {
        $response = $this->post('/api/invitation_links', [
            'organization' => $this->iri($this->createOrganization()),
            'label' => '',
            'expiresAt' => '2027-01-31T23:59:00+01:00',
            'maxUses' => 0,
        ]);

        self::assertResponseStatusCodeSame(422);
        self::assertSame(['label', 'maxUses'], array_keys($this->violations($response)));
    }

    public function testExpiredInvitationLinkIsNotUsable(): void
    {
        $this->post('/api/invitation_links', ['organization' => $this->iri($this->createOrganization()), 'label' => 'Vieux', 'expiresAt' => '2020-01-01T00:00:00+00:00']);

        self::assertJsonContains(['usable' => false]);
    }

    public function testChatMessageAndModeration(): void
    {
        $organization = $this->createOrganization();
        $event = $this->createEvent($organization);
        $team = $this->createTeam($organization);
        $author = $this->createUser();

        $response = $this->post('/api/messages', ['event' => $this->iri($event), 'team' => $this->iri($team), 'author' => $this->iri($author), 'text' => 'Besoin de monnaie à la buvette']);
        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['hidden' => false, 'team' => $this->iri($team)]);

        $this->patch($response->toArray()['@id'], ['hidden' => true, 'text' => 'Texte modifié']);
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['hidden' => true, 'text' => 'Besoin de monnaie à la buvette']);
    }

    public function testEmptyChatMessageIsRejected(): void
    {
        $organization = $this->createOrganization();

        $response = $this->post('/api/messages', ['event' => $this->iri($this->createEvent($organization)), 'author' => $this->iri($this->createUser()), 'text' => '']);

        self::assertResponseStatusCodeSame(422);
        self::assertArrayHasKey('text', $this->violations($response));
    }

    public function testMessagesCannotBeDeleted(): void
    {
        $message = $this->save(new Message($this->createEvent($this->createOrganization()), $this->createUser(), 'Bonjour'));

        $this->delete($this->iri($message));

        self::assertResponseStatusCodeSame(405);
    }

    public function testNotificationsAreReadOnly(): void
    {
        $notification = $this->save(new Notification($this->createUser(), 'Confirmez votre présence', 'Fête · Caisse', NotificationType::Action, '/a/token'));

        $this->get($this->iri($notification));
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['read' => false, 'type' => 'action', 'link' => '/a/token']);

        $this->patch($this->iri($notification), ['read' => true]);
        self::assertResponseStatusCodeSame(405);
    }

    public function testSatisfactionResponse(): void
    {
        $event = $this->createEvent($this->createOrganization());
        $user = $this->createUser();
        $payload = ['event' => $this->iri($event), 'user' => $this->iri($user), 'rating' => 5, 'wouldReturn' => 'peut_etre', 'comment' => 'Top'];

        $this->post('/api/satisfaction_responses', $payload);
        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['rating' => 5, 'wouldReturn' => 'peut_etre']);

        $response = $this->post('/api/satisfaction_responses', $payload);
        self::assertResponseStatusCodeSame(422);
        self::assertSame(['user' => 'Ce bénévole a déjà répondu au questionnaire de cet événement.'], $this->violations($response));
    }

    public function testSatisfactionRuleViolationsBecome422(): void
    {
        $payload = ['event' => $this->iri($this->createEvent($this->createOrganization())), 'user' => $this->iri($this->createUser())];

        $this->post('/api/satisfaction_responses', $payload + ['rating' => 9, 'wouldReturn' => 'oui']);
        self::assertResponseStatusCodeSame(422);
        self::assertJsonContains(['detail' => 'La note doit être comprise entre 1 et 5.']);

        $this->post('/api/satisfaction_responses', $payload + ['rating' => 3, 'wouldReturn' => 'jamais']);
        self::assertResponseStatusCodeSame(422);
    }

    public function testAuditLogIsReadOnly(): void
    {
        $organization = $this->createOrganization();
        $entry = $this->save(new AuditEntry($organization, null, 'Remplacement · escalade', 'Caisse'));

        $this->get($this->iri($entry));
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['system' => true, 'action' => 'Remplacement · escalade', 'organization' => $this->iri($organization)]);
        self::assertArrayNotHasKey('author', $this->client->getResponse()->toArray(), 'Action du système : pas d\'auteur.');

        $this->post('/api/audit_entries', []);
        self::assertResponseStatusCodeSame(405);
    }
}
