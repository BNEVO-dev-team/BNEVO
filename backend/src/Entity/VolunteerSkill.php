<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Enum\ValidationStatus;
use App\Repository\VolunteerSkillRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Bridge\Doctrine\Validator\Constraints\UniqueEntity;
use Symfony\Component\Uid\Uuid;

/**
 * Compétence déclarée par un bénévole (classe d'association User — Skill).
 */
#[ORM\Entity(repositoryClass: VolunteerSkillRepository::class)]
#[ORM\UniqueConstraint(name: 'uniq_volunteer_skill', columns: ['user_id', 'skill_id'])]
#[UniqueEntity(fields: ['user', 'skill'], message: 'Ce bénévole a déjà déclaré cette compétence.', errorPath: 'skill')]
#[ApiResource(
    description: <<<'MD'
        Compétence déclarée par un bénévole : lien entre un `User` et une `Skill` du référentiel. Front : `CompetenceBenevole`.

        - Une seule déclaration par couple bénévole / compétence (`422` sinon).
        - Cycle : `declared` (déclarée) → `pending` (justificatif déposé) → `validated` ou `rejected` par l'organisateur. Le bénévole est notifié du résultat *(à implémenter)*.
        - Seule une compétence **validée** et **non expirée** rend le bénévole éligible aux créneaux qui l'exigent (EF-13).
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'user', description: 'Bénévole. Fixé à la création.')]
#[ApiProperty(property: 'skill', description: 'Compétence du référentiel. Fixée à la création. Front : `competenceId`.')]
#[ApiProperty(
    property: 'status',
    description: 'État de validation : `declared`, `pending`, `validated` ou `rejected`. Le bénévole ne peut choisir que `declared` ou `pending` ; valider ou refuser est réservé à un organisateur (`403` sinon). Front : `declaree`, `en_attente`, `validee`, `refusee`.',
    securityPostDenormalize: "is_granted('VALIDATE', object) or object.getStatus().value in ['declared', 'pending'] or (previous_object ? previous_object.getStatus() == object.getStatus() : false)",
    extraProperties: ['throw_on_access_denied' => true],
)]
#[ApiProperty(property: 'proofName', description: 'Nom du justificatif déposé. Front : `justificatifNom`.')]
#[ApiProperty(property: 'proofUrl', description: 'URL du justificatif déposé. Front : `justificatifUrl`.')]
#[ApiProperty(property: 'expiresAt', description: "Date d'expiration, pour les compétences qui expirent (`Skill.hasExpiry`). Front : `expireLe`.")]
#[ApiProperty(property: 'expired', description: "Vrai si la date d'expiration est passée : la compétence ne compte plus pour l'éligibilité.")]
class VolunteerSkill
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'volunteerSkills')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Skill $skill;

    #[ORM\Column(enumType: ValidationStatus::class)]
    private ValidationStatus $status = ValidationStatus::Declared;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $proofName = null;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $proofUrl = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $expiresAt = null;

    public function __construct(User $user, Skill $skill)
    {
        $this->id = Uuid::v7();
        $this->user = $user;
        $this->skill = $skill;
    }

    public function isExpired(?\DateTimeImmutable $now = null): bool
    {
        return null !== $this->expiresAt && $this->expiresAt < ($now ?? new \DateTimeImmutable());
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getSkill(): Skill
    {
        return $this->skill;
    }

    public function getStatus(): ValidationStatus
    {
        return $this->status;
    }

    public function setStatus(ValidationStatus $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function getProofName(): ?string
    {
        return $this->proofName;
    }

    public function setProofName(?string $proofName): static
    {
        $this->proofName = $proofName;

        return $this;
    }

    public function getProofUrl(): ?string
    {
        return $this->proofUrl;
    }

    public function setProofUrl(?string $proofUrl): static
    {
        $this->proofUrl = $proofUrl;

        return $this;
    }

    public function getExpiresAt(): ?\DateTimeImmutable
    {
        return $this->expiresAt;
    }

    public function setExpiresAt(?\DateTimeImmutable $expiresAt): static
    {
        $this->expiresAt = $expiresAt;

        return $this;
    }
}
