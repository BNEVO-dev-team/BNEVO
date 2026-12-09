<?php

namespace App\Tests\Api;

use App\Entity\Device;
use App\Entity\Message;
use App\Entity\Organization;
use App\Entity\Shift;
use App\Entity\Skill;
use App\Entity\Team;
use App\Entity\User;
use App\Entity\VolunteerSkill;
use App\Enum\Role;

/**
 * Droits selon l'organisation, le rôle du membre et la propriété des données (ResourceVoter,
 * OrganizationScopeExtension). `$this->me` est organisateur de « Festival » ; d'autres utilisateurs
 * y ont chacun un rôle, et « Autre asso » est une organisation étrangère.
 */
final class AuthorizationApiTest extends BnevoApiTestCase
{
    private Organization $org;
    private Team $buvette;
    private Team $accueil;
    private Shift $shift;
    private User $volunteer;
    private User $lead;
    private User $observer;
    private Organization $otherOrg;
    private User $outsider;

    protected function setUp(): void
    {
        parent::setUp();

        $this->org = $this->createOrganization('Festival');
        $this->buvette = $this->createTeam($this->org, 'Buvette');
        $this->accueil = $this->createTeam($this->org, 'Accueil');
        $this->shift = $this->createShift($this->createEvent($this->org), $this->buvette);

        $this->volunteer = $this->createUser('Bénévole', 'benevole@example.org');
        $this->join($this->volunteer, $this->org, Role::Volunteer);
        $this->lead = $this->createUser('Cheffe', 'cheffe@example.org');
        $this->join($this->lead, $this->org, Role::TeamLead, $this->buvette);
        $this->observer = $this->createUser('Observateur');
        $this->join($this->observer, $this->org, Role::Observer);

        $this->outsider = $this->createUser('Extérieur', 'exterieur@example.org');
        $this->otherOrg = $this->save(new Organization('Autre asso', 'association'));
        $this->join($this->outsider, $this->otherOrg, Role::Organizer);
    }

    // ------------------------------------------------------------ Cloisonnement entre organisations

    public function testOutsiderCannotReadAnotherOrganization(): void
    {
        $this->loginAs($this->outsider);

        $this->get($this->iri($this->org));
        self::assertResponseStatusCodeSame(403);

        $this->get($this->iri($this->shift));
        self::assertResponseStatusCodeSame(403);
    }

    public function testCollectionsOnlyListOwnOrganizations(): void
    {
        $this->createEvent($this->otherOrg, 'Événement étranger');

        $events = $this->get('/api/events')->toArray()['member'];
        self::assertSame(['Fête de quartier'], array_column($events, 'title'));

        $organizations = $this->get('/api/organizations')->toArray()['member'];
        self::assertSame(['Festival'], array_column($organizations, 'name'));
    }

    public function testCannotLinkResourceToAnotherOrganization(): void
    {
        $foreignTeam = $this->createTeam($this->otherOrg, 'Pôle étranger');

        $this->post('/api/shifts', [
            'event' => $this->iri($this->shift->getEvent()),
            'team' => $this->iri($foreignTeam),
            'position' => 'Caisse',
            'start' => '2027-06-01T10:00:00+00:00',
            'end' => '2027-06-01T12:00:00+00:00',
        ]);

        self::assertResponseStatusCodeSame(403);
    }

    public function testCannotMakeOneselfOrganizerOfAnotherOrganization(): void
    {
        $this->loginAs($this->outsider);

        $this->post('/api/memberships', ['user' => $this->iri($this->outsider), 'organization' => $this->iri($this->org), 'role' => 'organizer']);

        self::assertResponseStatusCodeSame(403);
    }

    // ------------------------------------------------------------ Rôles

    public function testVolunteerCannotManageTheOrganization(): void
    {
        $this->loginAs($this->volunteer);

        $this->patch($this->iri($this->org), ['name' => 'Piraté']);
        self::assertResponseStatusCodeSame(403);

        $this->post('/api/events', ['organization' => $this->iri($this->org), 'title' => 'X', 'start' => '2027-07-01T10:00:00+00:00', 'end' => '2027-07-01T12:00:00+00:00']);
        self::assertResponseStatusCodeSame(403);

        $this->patch($this->iri($this->shift), ['maxStaff' => 50]);
        self::assertResponseStatusCodeSame(403);

        $this->patch($this->iri($this->membershipOf($this->volunteer)), ['role' => 'organizer']);
        self::assertResponseStatusCodeSame(403);
    }

    public function testVolunteerCanReadTheOrganization(): void
    {
        $this->loginAs($this->volunteer);

        $this->get($this->iri($this->shift));
        self::assertResponseIsSuccessful();
    }

    public function testTeamLeadManagesOnlyTheirTeam(): void
    {
        $this->loginAs($this->lead);

        $this->patch($this->iri($this->shift), ['maxStaff' => 6]);
        self::assertResponseIsSuccessful();

        // Déplacer le créneau dans un autre pôle : refusé (contrôle après désérialisation).
        $this->patch($this->iri($this->shift), ['team' => $this->iri($this->accueil)]);
        self::assertResponseStatusCodeSame(403);

        $otherShift = $this->createShift($this->managed($this->shift)->getEvent(), $this->managed($this->accueil));
        $this->patch($this->iri($otherShift), ['maxStaff' => 6]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testObserverIsReadOnly(): void
    {
        $this->loginAs($this->observer);

        $this->get($this->iri($this->shift));
        self::assertResponseIsSuccessful();

        $this->post('/api/assignments', ['shift' => $this->iri($this->shift), 'volunteer' => $this->iri($this->observer)]);
        self::assertResponseStatusCodeSame(403);
    }

    public function testCreatorOfAnOrganizationBecomesOrganizer(): void
    {
        $this->loginAs($this->volunteer);

        $response = $this->post('/api/organizations', ['name' => 'Nouvelle asso', 'type' => 'association']);
        self::assertResponseStatusCodeSame(201);

        $this->patch($response->toArray()['@id'], ['name' => 'Nouvelle asso renommée']);
        self::assertResponseIsSuccessful();
    }

    // ------------------------------------------------------------ Inscriptions

    public function testVolunteerRegistersThemselves(): void
    {
        $this->loginAs($this->volunteer);

        $this->post('/api/assignments', ['shift' => $this->iri($this->shift), 'volunteer' => $this->iri($this->volunteer)]);

        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['status' => 'registered']);
    }

    public function testVolunteerCannotChooseTheirStatus(): void
    {
        $this->loginAs($this->volunteer);

        $this->post('/api/assignments', ['shift' => $this->iri($this->shift), 'volunteer' => $this->iri($this->volunteer), 'status' => 'present']);

        self::assertResponseStatusCodeSame(403);
    }

    public function testVolunteerCannotRegisterSomeoneElse(): void
    {
        $this->loginAs($this->volunteer);

        $this->post('/api/assignments', ['shift' => $this->iri($this->shift), 'volunteer' => $this->iri($this->lead)]);

        self::assertResponseStatusCodeSame(403);
    }

    public function testTeamLeadRegistersVolunteersOfTheOrganizationOnly(): void
    {
        $this->loginAs($this->lead);

        $this->post('/api/assignments', ['shift' => $this->iri($this->shift), 'volunteer' => $this->iri($this->volunteer), 'status' => 'confirmed']);
        self::assertResponseStatusCodeSame(201);

        $this->post('/api/assignments', ['shift' => $this->iri($this->shift), 'volunteer' => $this->iri($this->outsider)]);
        self::assertResponseStatusCodeSame(403);
    }

    // ------------------------------------------------------------ Champs protégés

    public function testOnlyOrganizerValidatesSkills(): void
    {
        $skill = $this->save(new Skill($this->managed($this->org), 'PSC1'));
        $this->loginAs($this->volunteer);

        $this->post('/api/volunteer_skills', ['user' => $this->iri($this->volunteer), 'skill' => $this->iri($skill), 'status' => 'validated']);
        self::assertResponseStatusCodeSame(403);

        $response = $this->post('/api/volunteer_skills', ['user' => $this->iri($this->volunteer), 'skill' => $this->iri($skill), 'status' => 'pending']);
        self::assertResponseStatusCodeSame(201);
        $iri = $response->toArray()['@id'];

        $this->patch($iri, ['status' => 'validated']);
        self::assertResponseStatusCodeSame(403);

        $this->loginAs($this->me);
        $this->patch($iri, ['status' => 'validated']);
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['status' => 'validated']);
    }

    public function testMessageAuthorMustBeTheCurrentUser(): void
    {
        $this->loginAs($this->volunteer);

        $this->post('/api/messages', ['event' => $this->iri($this->shift->getEvent()), 'author' => $this->iri($this->lead), 'text' => 'Usurpation']);
        self::assertResponseStatusCodeSame(403);

        $this->post('/api/messages', ['event' => $this->iri($this->shift->getEvent()), 'author' => $this->iri($this->volunteer), 'text' => 'Bonjour']);
        self::assertResponseStatusCodeSame(201);
    }

    public function testOnlyModeratorsHideMessages(): void
    {
        $message = $this->save(new Message($this->managed($this->shift)->getEvent(), $this->managed($this->volunteer), 'Bonjour', $this->managed($this->buvette)));

        $this->loginAs($this->volunteer);
        $this->patch($this->iri($message), ['hidden' => true]);
        self::assertResponseStatusCodeSame(403);

        $this->loginAs($this->lead);
        $this->patch($this->iri($message), ['hidden' => true]);
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['hidden' => true]);

        // Masqué : invisible des autres bénévoles, visible de son auteur.
        $other = $this->createUser('Autre bénévole');
        $this->join($other, $this->org);
        $this->loginAs($other);
        $this->get($this->iri($message));
        self::assertResponseStatusCodeSame(403);

        $this->loginAs($this->volunteer);
        $this->get($this->iri($message));
        self::assertResponseIsSuccessful();
    }

    public function testContactDetailsAreVisibleOnlyToStaff(): void
    {
        $this->loginAs($this->volunteer);
        $data = $this->get($this->iri($this->lead))->toArray();
        self::assertResponseIsSuccessful();
        self::assertArrayNotHasKey('email', $data, 'Un bénévole ne voit pas l\'email des autres.');
        self::assertSame('Cheffe', $data['firstName']);

        $self = $this->get($this->iri($this->volunteer))->toArray();
        self::assertSame('benevole@example.org', $self['email']);

        $this->loginAs($this->lead);
        self::assertSame('benevole@example.org', $this->get($this->iri($this->volunteer))->toArray()['email'] ?? null);
    }

    public function testUsersOfOtherOrganizationsAreInvisible(): void
    {
        $this->loginAs($this->volunteer);

        $this->get($this->iri($this->outsider));
        self::assertResponseStatusCodeSame(403);

        $names = array_column($this->get('/api/users')->toArray()['member'], 'firstName');
        self::assertNotContains('Extérieur', $names);
        self::assertContains('Cheffe', $names);
    }

    public function testUserCannotEditSomeoneElse(): void
    {
        $this->loginAs($this->volunteer);

        $this->patch($this->iri($this->lead), ['firstName' => 'Piraté']);

        self::assertResponseStatusCodeSame(403);
    }

    public function testSensitiveUserFlagsAreReadOnly(): void
    {
        $this->loginAs($this->volunteer);

        $this->patch($this->iri($this->volunteer), ['mobileVerified' => true, 'twoFactorEnabled' => true, 'firstName' => 'Camille']);

        self::assertResponseIsSuccessful();
        self::assertJsonContains(['mobileVerified' => false, 'twoFactorEnabled' => false, 'firstName' => 'Camille']);
    }

    public function testMinorCannotValidateTheirOwnParentalConsent(): void
    {
        $this->loginAs($this->volunteer);

        $this->patch($this->iri($this->volunteer), ['parentalConsent' => ['status' => 'validated', 'fileName' => 'autorisation.pdf']]);
        self::assertResponseStatusCodeSame(403);

        $this->patch($this->iri($this->volunteer), ['parentalConsent' => ['status' => 'pending', 'fileName' => 'autorisation.pdf']]);
        self::assertResponseIsSuccessful();

        $this->loginAs($this->me);
        $this->patch($this->iri($this->volunteer), ['parentalConsent' => ['status' => 'validated', 'fileName' => 'autorisation.pdf']]);
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['parentalConsent' => ['status' => 'validated']]);

        // L'organisateur ne touche pas à l'identité : changer l'email détournerait le lien de connexion.
        $this->patch($this->iri($this->volunteer), ['email' => 'pirate@example.org']);
        self::assertResponseStatusCodeSame(403);
    }

    // ------------------------------------------------------------ Données personnelles

    public function testPersonalDataBelongsToItsOwner(): void
    {
        $device = $this->save(new Device($this->managed($this->volunteer), 'Téléphone'));
        $slot = $this->save($this->managed($this->volunteer)->addRecurringSlot(6, '09:00', '12:00'));

        $this->loginAs($this->outsider);
        $this->get($this->iri($slot));
        self::assertResponseStatusCodeSame(403);
        $this->delete($this->iri($device));
        self::assertResponseStatusCodeSame(403);
        $this->post('/api/recurring_slots', ['user' => $this->iri($this->volunteer), 'weekday' => 1, 'start' => '09:00', 'end' => '12:00']);
        self::assertResponseStatusCodeSame(403);

        // L'encadrement de son organisation voit ses disponibilités pour planifier.
        $this->loginAs($this->lead);
        $this->get($this->iri($slot));
        self::assertResponseIsSuccessful();
        // Mais pas ses appareils.
        $this->get($this->iri($device));
        self::assertResponseStatusCodeSame(403);

        $this->loginAs($this->volunteer);
        $this->delete($this->iri($device));
        self::assertResponseStatusCodeSame(204);
    }

    public function testAuditLogIsReservedToOrganizers(): void
    {
        $this->loginAs($this->lead);

        self::assertSame(0, $this->get('/api/audit_entries')->toArray()['totalItems']);
    }

    public function testSignupIsPublic(): void
    {
        $this->logout();

        $this->post('/api/users', ['firstName' => 'Nouveau', 'lastName' => 'Bénévole', 'email' => 'nouveau@example.org']);

        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['firstName' => 'Nouveau']);
    }

    public function testVolunteerSkillOfAnotherUserIsHiddenFromVolunteers(): void
    {
        $skill = $this->save(new Skill($this->managed($this->org), 'Permis B'));
        $volunteerSkill = $this->save(new VolunteerSkill($this->managed($this->lead), $skill));

        $this->loginAs($this->volunteer);
        $this->get($this->iri($volunteerSkill));

        self::assertResponseStatusCodeSame(403);
    }

    private function membershipOf(User $user): \App\Entity\Membership
    {
        return $this->managed($user)->getMembershipIn($this->managed($this->org));
    }
}
