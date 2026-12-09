<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\InvitationLinkRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Lien d'invitation à rejoindre une organisation (optionnellement ciblé sur un événement).
 */
#[ORM\Entity(repositoryClass: InvitationLinkRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Lien d'invitation à rejoindre une organisation, éventuellement ciblé sur un événement. Front : `LienInvitation`.

        - Le `code` est généré par le serveur ; il forme l'URL partagée aux futurs bénévoles.
        - Un lien est **utilisable** s'il n'est pas révoqué, pas expiré et sous son nombre maximal d'utilisations. Sinon l'utilisation est refusée (`409`).
        - Avec `approvalRequired`, les inscriptions faites par ce lien restent `pending` jusqu'à validation d'un organisateur.
        - La révocation est définitive *(opération à implémenter, `InvitationLink::revoke()`)*.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'organization', description: 'Organisation à rejoindre. Fixée à la création. Front : `orgId`.')]
#[ApiProperty(property: 'event', description: 'Événement ciblé, facultatif. Fixé à la création. Front : `evenementId`.')]
#[ApiProperty(property: 'code', description: "Code unique de l'invitation, généré par le serveur.", example: '9f2c4e1a7b3d5f60')]
#[ApiProperty(property: 'label', description: 'Libellé interne, ex. « Affiche mairie ». Front : `libelle`.')]
#[ApiProperty(property: 'createdAt', description: 'Date de création. Front : `creeLe`.')]
#[ApiProperty(property: 'expiresAt', description: "Date d'expiration. Front : `expireLe`.")]
#[ApiProperty(property: 'maxUses', description: "Nombre maximal d'utilisations ; `null` = illimité. Front : `maxUtilisations`.")]
#[ApiProperty(property: 'uses', description: "Nombre d'utilisations. Front : `utilisations`.")]
#[ApiProperty(property: 'revoked', description: 'Lien révoqué. Front : `revoque`.')]
#[ApiProperty(property: 'approvalRequired', description: "Les inscriptions par ce lien doivent être validées par un organisateur (désactivé par défaut). Front : `validationRequise`.")]
#[ApiProperty(property: 'usable', description: 'Vrai si le lien peut encore servir (ni révoqué, ni expiré, ni épuisé).')]
class InvitationLink
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'invitationLinks')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Organization $organization;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'CASCADE')]
    private ?Event $event = null;

    #[ORM\Column(length: 32, unique: true)]
    private string $code;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $label;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column]
    private \DateTimeImmutable $expiresAt;

    /** null = illimité */
    #[ORM\Column(nullable: true)]
    #[Assert\Positive]
    private ?int $maxUses = null;

    #[ORM\Column]
    private int $uses = 0;

    #[ORM\Column]
    private bool $revoked = false;

    /** Validation des inscriptions par l'organisateur (désactivée par défaut). */
    #[ORM\Column]
    private bool $approvalRequired = false;

    public function __construct(Organization $organization, string $label, \DateTimeImmutable $expiresAt, ?Event $event = null)
    {
        $this->id = Uuid::v7();
        $this->organization = $organization;
        $this->label = $label;
        $this->expiresAt = $expiresAt;
        $this->event = $event;
        $this->code = bin2hex(random_bytes(8));
        $this->createdAt = new \DateTimeImmutable();
    }

    public function isUsable(?\DateTimeImmutable $now = null): bool
    {
        return !$this->revoked
            && $this->expiresAt > ($now ?? new \DateTimeImmutable())
            && (null === $this->maxUses || $this->uses < $this->maxUses);
    }

    /**
     * @throws \DomainException si le lien est révoqué, expiré ou épuisé
     */
    public function use(): void
    {
        if (!$this->isUsable()) {
            throw new \DomainException('Ce lien d\'invitation n\'est plus valide.');
        }

        ++$this->uses;
    }

    public function revoke(): void
    {
        $this->revoked = true;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getOrganization(): Organization
    {
        return $this->organization;
    }

    public function getEvent(): ?Event
    {
        return $this->event;
    }

    public function getCode(): string
    {
        return $this->code;
    }

    public function getLabel(): string
    {
        return $this->label;
    }

    public function setLabel(string $label): static
    {
        $this->label = $label;

        return $this;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getExpiresAt(): \DateTimeImmutable
    {
        return $this->expiresAt;
    }

    public function setExpiresAt(\DateTimeImmutable $expiresAt): static
    {
        $this->expiresAt = $expiresAt;

        return $this;
    }

    public function getMaxUses(): ?int
    {
        return $this->maxUses;
    }

    public function setMaxUses(?int $maxUses): static
    {
        $this->maxUses = $maxUses;

        return $this;
    }

    public function getUses(): int
    {
        return $this->uses;
    }

    public function isRevoked(): bool
    {
        return $this->revoked;
    }

    public function isApprovalRequired(): bool
    {
        return $this->approvalRequired;
    }

    public function setApprovalRequired(bool $approvalRequired): static
    {
        $this->approvalRequired = $approvalRequired;

        return $this;
    }
}
