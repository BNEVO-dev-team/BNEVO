<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\SkillRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Compétence du référentiel d'une organisation (EF-06).
 */
#[ORM\Entity(repositoryClass: SkillRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Compétence du référentiel d'une organisation : secourisme, permis B, caisse… (EF-06). Front : `Competence`.

        - Un créneau peut exiger des compétences (`Shift.requiredSkills`). Un bénévole n'y est éligible que si chacune est **validée** et **non expirée** (EF-13).
        - Les bénévoles déclarent leurs compétences via `VolunteerSkill`.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'organization', description: 'Organisation propriétaire du référentiel. Fixée à la création. Front : `orgId`.')]
#[ApiProperty(property: 'name', description: 'Nom de la compétence. Front : `nom`.', example: 'PSC1')]
#[ApiProperty(property: 'proofRequired', description: "Un justificatif doit être déposé puis validé par l'organisateur. Front : `justificatifRequis`.")]
#[ApiProperty(property: 'hasExpiry', description: "La compétence a une date d'expiration (secourisme, permis…). Front : `avecExpiration`.")]
#[ApiProperty(property: 'expiry', readable: false, writable: false)] // doublon de hasExpiry déduit du getter hasExpiry()
class Skill
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'skills')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Organization $organization;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $name;

    #[ORM\Column]
    private bool $proofRequired = false;

    /** La compétence expire (secourisme, permis…). */
    #[ORM\Column]
    private bool $hasExpiry = false;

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

    public function isProofRequired(): bool
    {
        return $this->proofRequired;
    }

    public function setProofRequired(bool $proofRequired): static
    {
        $this->proofRequired = $proofRequired;

        return $this;
    }

    public function hasExpiry(): bool
    {
        return $this->hasExpiry;
    }

    /** Lecture du champ « hasExpiry » par le serializer (voir User::getIsAdult()). */
    public function getHasExpiry(): bool
    {
        return $this->hasExpiry;
    }

    public function setHasExpiry(bool $hasExpiry): static
    {
        $this->hasExpiry = $hasExpiry;

        return $this;
    }
}
