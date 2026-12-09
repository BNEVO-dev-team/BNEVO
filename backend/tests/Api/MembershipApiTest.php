<?php

namespace App\Tests\Api;

use App\Entity\Membership;
use App\Entity\Skill;

final class MembershipApiTest extends BnevoApiTestCase
{
    public function testCreateAndListOnTheOrganization(): void
    {
        $organization = $this->createOrganization();
        $team = $this->createTeam($organization);
        $user = $this->createUser();

        $this->post('/api/memberships', ['user' => $this->iri($user), 'organization' => $this->iri($organization), 'role' => 'team_lead', 'team' => $this->iri($team)]);

        self::assertResponseStatusCodeSame(201);
        self::assertMatchesResourceItemJsonSchema(Membership::class);
        self::assertJsonContains(['role' => 'team_lead', 'team' => $this->iri($team)]);
    }

    public function testOneMembershipPerUserAndOrganization(): void
    {
        $organization = $this->createOrganization();
        $user = $this->createUser();
        $payload = ['user' => $this->iri($user), 'organization' => $this->iri($organization), 'role' => 'volunteer'];
        $this->post('/api/memberships', $payload);

        $response = $this->post('/api/memberships', ['role' => 'observer'] + $payload);

        self::assertResponseStatusCodeSame(422);
        self::assertSame(['user' => 'Cet utilisateur est déjà membre de cette organisation.'], $this->violations($response));
    }

    public function testSameUserInTwoOrganizations(): void
    {
        $user = $this->createUser();

        foreach ([$this->createOrganization('A'), $this->createOrganization('B')] as $organization) {
            $this->post('/api/memberships', ['user' => $this->iri($user), 'organization' => $this->iri($organization), 'role' => 'volunteer']);
            self::assertResponseStatusCodeSame(201);
        }
    }

    public function testUnknownRoleIsRejected(): void
    {
        $this->post('/api/memberships', ['user' => $this->iri($this->createUser()), 'organization' => $this->iri($this->createOrganization()), 'role' => 'admin']);

        self::assertResponseStatusCodeSame(400);
    }

    public function testChangeRoleThenRemove(): void
    {
        $membership = $this->save(new Membership($this->createUser(), $this->createOrganization(), \App\Enum\Role::Volunteer));

        $this->patch($this->iri($membership), ['role' => 'organizer']);
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['role' => 'organizer']);

        $this->delete($this->iri($membership));
        self::assertResponseStatusCodeSame(204);
    }

    public function testVolunteerSkillIsUniquePerVolunteer(): void
    {
        $organization = $this->createOrganization();
        $skill = $this->save(new Skill($organization, 'PSC1'));
        $user = $this->createUser();
        $payload = ['user' => $this->iri($user), 'skill' => $this->iri($skill)];

        $this->post('/api/volunteer_skills', $payload);
        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['status' => 'declared', 'expired' => false]);

        $response = $this->post('/api/volunteer_skills', $payload);
        self::assertResponseStatusCodeSame(422);
        self::assertSame(['skill' => 'Ce bénévole a déjà déclaré cette compétence.'], $this->violations($response));
    }

    public function testExpiredVolunteerSkill(): void
    {
        $organization = $this->createOrganization();
        $skill = $this->save((new Skill($organization, 'PSC1'))->setHasExpiry(true));

        $this->post('/api/volunteer_skills', ['user' => $this->iri($this->createUser()), 'skill' => $this->iri($skill), 'status' => 'validated', 'expiresAt' => '2020-01-01T00:00:00+00:00']);

        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['status' => 'validated', 'expired' => true]);
    }

    public function testSkillDuplicateGetterIsNotExposed(): void
    {
        $skill = $this->save((new Skill($this->createOrganization(), 'Permis B'))->setHasExpiry(true));

        $data = $this->get($this->iri($skill))->toArray();

        self::assertTrue($data['hasExpiry']);
        self::assertArrayNotHasKey('expiry', $data);
    }
}
