<?php

namespace App\Entity;

use App\Repository\ActionTokenRepository;
use App\Security\SecretToken;
use Doctrine\ORM\Mapping as ORM;

/**
 * Jeton d'action à usage unique (page d'action ouverte depuis une notification, un email ou un SMS) :
 * confirmation d'une affectation ou réponse à une demande de remplacement.
 *
 * Seule l'empreinte du jeton est stockée (colonne « token ») ; le jeton en clair n'est disponible
 * qu'à la création, pour être placé dans le lien envoyé.
 */
#[ORM\Entity(repositoryClass: ActionTokenRepository::class)]
class ActionToken
{
    public const string TYPE_CONFIRMATION = 'confirmation';
    public const string TYPE_REPLACEMENT = 'remplacement';

    #[ORM\Id]
    #[ORM\Column(name: 'token', length: 64)]
    private string $tokenHash;

    /** Jeton en clair, jamais persisté. */
    private ?string $plainToken = null;

    /** confirmation | remplacement */
    #[ORM\Column(length: 20)]
    private string $type;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'CASCADE')]
    private ?Assignment $assignment = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'CASCADE')]
    private ?ReplacementRequest $request = null;

    #[ORM\Column]
    private \DateTimeImmutable $expiresAt;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $usedAt = null;

    private function __construct(string $type, User $user, \DateTimeImmutable $expiresAt)
    {
        $secret = SecretToken::generate();
        $this->tokenHash = $secret->hash;
        $this->plainToken = $secret->plain;
        $this->type = $type;
        $this->user = $user;
        $this->expiresAt = $expiresAt;
    }

    public static function forConfirmation(Assignment $assignment, \DateTimeImmutable $expiresAt): self
    {
        $token = new self(self::TYPE_CONFIRMATION, $assignment->getVolunteer(), $expiresAt);
        $token->assignment = $assignment;

        return $token;
    }

    public static function forReplacement(ReplacementRequest $request, User $user, \DateTimeImmutable $expiresAt): self
    {
        $token = new self(self::TYPE_REPLACEMENT, $user, $expiresAt);
        $token->request = $request;

        return $token;
    }

    public function isValid(?\DateTimeImmutable $now = null): bool
    {
        return null === $this->usedAt && $this->expiresAt > ($now ?? new \DateTimeImmutable());
    }

    /**
     * @throws \DomainException si le jeton est expiré ou déjà utilisé
     */
    public function consume(): void
    {
        if (!$this->isValid()) {
            throw new \DomainException('Ce lien d\'action est expiré ou a déjà été utilisé.');
        }

        $this->usedAt = new \DateTimeImmutable();
    }

    public function getTokenHash(): string
    {
        return $this->tokenHash;
    }

    /** Jeton en clair : disponible uniquement sur l'instance qui vient d'être créée. */
    public function getPlainToken(): ?string
    {
        return $this->plainToken;
    }

    public function getType(): string
    {
        return $this->type;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getAssignment(): ?Assignment
    {
        return $this->assignment;
    }

    public function getRequest(): ?ReplacementRequest
    {
        return $this->request;
    }

    public function getExpiresAt(): \DateTimeImmutable
    {
        return $this->expiresAt;
    }

    public function getUsedAt(): ?\DateTimeImmutable
    {
        return $this->usedAt;
    }
}
