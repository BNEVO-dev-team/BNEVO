<?php

namespace App\Entity;

use App\Repository\SessionRepository;
use App\Security\SecretToken;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * Session de connexion : utilisateur, contexte actif (membership) et appareil.
 *
 * Le client s'authentifie avec un jeton opaque (en-tête « Authorization: Bearer … »).
 * Seule son empreinte est stockée ; le jeton en clair n'est remis qu'une fois, à l'ouverture.
 */
#[ORM\Entity(repositoryClass: SessionRepository::class)]
#[ORM\Table(name: 'user_session')]
class Session
{
    /** Durée de vie d'une session (non glissante). */
    public const string TTL = '+30 days';

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\Column(length: 64, unique: true)]
    private string $tokenHash;

    /** Jeton en clair, jamais persisté. */
    private ?string $plainToken = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    /** Contexte actif (organisation + rôle) ; null tant que l'utilisateur n'est membre d'aucune organisation. */
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'SET NULL')]
    private ?Membership $membership;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'SET NULL')]
    private ?Device $device = null;

    #[ORM\Column]
    private bool $twoFactorPassed = false;

    #[ORM\Column]
    private \DateTimeImmutable $expiresAt;

    public function __construct(User $user, ?Membership $membership, ?\DateTimeImmutable $expiresAt = null, ?Device $device = null)
    {
        if (null !== $membership && $membership->getUser() !== $user) {
            throw new \InvalidArgumentException('Le contexte actif doit être une appartenance de l\'utilisateur.');
        }

        $token = SecretToken::generate();
        $this->id = Uuid::v7();
        $this->tokenHash = $token->hash;
        $this->plainToken = $token->plain;
        $this->user = $user;
        $this->membership = $membership;
        $this->expiresAt = $expiresAt ?? new \DateTimeImmutable(self::TTL);
        $this->device = $device;
    }

    public function isExpired(?\DateTimeImmutable $now = null): bool
    {
        return $this->expiresAt <= ($now ?? new \DateTimeImmutable());
    }

    public function getId(): Uuid
    {
        return $this->id;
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

    public function getMembership(): ?Membership
    {
        return $this->membership;
    }

    public function setMembership(Membership $membership): static
    {
        if ($membership->getUser() !== $this->user) {
            throw new \InvalidArgumentException('Le contexte actif doit être une appartenance de l\'utilisateur.');
        }

        $this->membership = $membership;

        return $this;
    }

    public function getDevice(): ?Device
    {
        return $this->device;
    }

    public function setDevice(?Device $device): static
    {
        $this->device = $device;

        return $this;
    }

    public function isTwoFactorPassed(): bool
    {
        return $this->twoFactorPassed;
    }

    public function setTwoFactorPassed(bool $twoFactorPassed): static
    {
        $this->twoFactorPassed = $twoFactorPassed;

        return $this;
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
}
