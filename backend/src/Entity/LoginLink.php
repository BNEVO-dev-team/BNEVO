<?php

namespace App\Entity;

use App\Repository\LoginLinkRepository;
use App\Security\SecretToken;
use Doctrine\ORM\Mapping as ORM;

/**
 * Lien de connexion magique à usage unique (EF-03).
 *
 * Seule l'empreinte du jeton est stockée (colonne « token ») ; le jeton en clair n'est disponible
 * qu'à la création, pour être envoyé par email ou SMS.
 */
#[ORM\Entity(repositoryClass: LoginLinkRepository::class)]
class LoginLink
{
    /** Durée de validité d'un lien, alignée sur le front (VALIDITE_LIEN_MIN). */
    public const string TTL = '+15 minutes';

    #[ORM\Id]
    #[ORM\Column(name: 'token', length: 64)]
    private string $tokenHash;

    /** Jeton en clair, jamais persisté. */
    private ?string $plainToken = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column]
    private \DateTimeImmutable $expiresAt;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $usedAt = null;

    public function __construct(User $user, ?\DateTimeImmutable $expiresAt = null)
    {
        $token = SecretToken::generate();
        $this->tokenHash = $token->hash;
        $this->plainToken = $token->plain;
        $this->user = $user;
        $this->expiresAt = $expiresAt ?? new \DateTimeImmutable(self::TTL);
    }

    public function isValid(?\DateTimeImmutable $now = null): bool
    {
        return null === $this->usedAt && $this->expiresAt > ($now ?? new \DateTimeImmutable());
    }

    /**
     * @throws \DomainException si le lien est expiré ou déjà utilisé
     */
    public function consume(): void
    {
        if (!$this->isValid()) {
            throw new \DomainException('Ce lien de connexion est expiré ou a déjà été utilisé.');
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

    public function getUser(): User
    {
        return $this->user;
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
