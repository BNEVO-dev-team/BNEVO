<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Enum\Role;
use App\Repository\MembershipRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Bridge\Doctrine\Validator\Constraints\UniqueEntity;
use Symfony\Component\Uid\Uuid;

/**
 * Appartenance d'un utilisateur à une organisation, avec son rôle (et son pôle).
 */
#[ORM\Entity(repositoryClass: MembershipRepository::class)]
#[ORM\UniqueConstraint(name: 'uniq_membership_user_org', columns: ['user_id', 'organization_id'])]
#[UniqueEntity(fields: ['user', 'organization'], message: 'Cet utilisateur est déjà membre de cette organisation.', errorPath: 'user')]
#[ApiResource(
    description: <<<'MD'
        Appartenance d'un utilisateur à une organisation, avec son rôle. Front : `Membership`.

        - **Un seul membership par couple utilisateur / organisation** (`422` sinon). Un même utilisateur peut appartenir à plusieurs organisations : il choisit son espace actif à la connexion.
        - Rôles : `organizer` (organisateur, gère tout), `team_lead` (chef de pôle, limité à son pôle), `volunteer` (bénévole), `observer` (observateur, lecture seule).
        - `team` : le pôle que dirige un chef de pôle (obligatoire pour ce rôle, *à implémenter*) ; pour un bénévole, son pôle de rattachement, prioritaire dans les suggestions (RG-03).
        - Un bénévole qui s'inscrit à un créneau d'une organisation dont il n'est pas membre y devient `volunteer` *(à implémenter)*.
        - Plafond de l'abonnement : un nouveau `volunteer` est refusé quand le nombre de bénévoles actifs est atteint *(à implémenter : `Organization::checkVolunteerLimit()` existe mais n'est pas appelée)*.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'user', description: 'Utilisateur. Fixé à la création. Front : `userId`.')]
#[ApiProperty(property: 'organization', description: 'Organisation. Fixée à la création. Front : `orgId`.')]
#[ApiProperty(property: 'role', description: 'Rôle dans l\'organisation : `organizer`, `team_lead`, `volunteer` ou `observer`. Front : `organisateur`, `chef_pole`, `benevole`, `observateur`.')]
#[ApiProperty(property: 'team', description: 'Pôle : celui que dirige un chef de pôle, ou le pôle de rattachement d\'un bénévole. Front : `poleId`.')]
#[ApiProperty(property: 'organizer', readable: false, writable: false)] // déduit de isOrganizer(), usage interne
class Membership
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'memberships')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\ManyToOne(inversedBy: 'memberships')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Organization $organization;

    #[ORM\Column(enumType: Role::class)]
    private Role $role;

    /** Pôle (chef de pôle ou bénévole rattaché). */
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'SET NULL')]
    private ?Team $team = null;

    public function __construct(User $user, Organization $organization, Role $role, ?Team $team = null)
    {
        $this->id = Uuid::v7();
        $this->user = $user;
        $this->organization = $organization;
        $this->role = $role;
        $this->team = $team;

        // Les deux côtés de l'association restent cohérents en mémoire (droits, plafond de bénévoles).
        $user->getMemberships()->add($this);
        $organization->getMemberships()->add($this);
    }

    public function isOrganizer(): bool
    {
        return Role::Organizer === $this->role;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getOrganization(): Organization
    {
        return $this->organization;
    }

    public function getRole(): Role
    {
        return $this->role;
    }

    public function setRole(Role $role): static
    {
        $this->role = $role;

        return $this;
    }

    public function getTeam(): ?Team
    {
        return $this->team;
    }

    public function setTeam(?Team $team): static
    {
        $this->team = $team;

        return $this;
    }
}
