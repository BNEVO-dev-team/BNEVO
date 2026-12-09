<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\TeamRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Pôle d'une organisation.
 */
#[ORM\Entity(repositoryClass: TeamRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Pôle d'une organisation (accueil, buvette, logistique…). Front : `Pole`.

        - Chaque créneau (`Shift`) est rattaché à un pôle.
        - Un chef de pôle (`team_lead`) ne voit et ne gère que les créneaux, alertes et bénévoles de son pôle.
        - Chaque pôle a son propre canal de discussion dans le chat d'un événement (`Message.team`).
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'organization', description: 'Organisation propriétaire. Fixée à la création. Front : `orgId`.')]
#[ApiProperty(property: 'name', description: 'Nom du pôle. Front : `nom`.', example: 'Buvette')]
class Team
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'teams')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Organization $organization;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $name;

    public function __construct(Organization $organization, string $name)
    {
        $this->id = Uuid::v7();
        $this->organization = $organization;
        $this->name = $name;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getOrganization(): Organization
    {
        return $this->organization;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): static
    {
        $this->name = $name;

        return $this;
    }
}
