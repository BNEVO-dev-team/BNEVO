<?php

namespace App\Entity;

use App\Repository\LoginLinkRepository;
use Doctrine\ORM\Mapping as ORM;

/**
 * Lien de connexion magique à usage unique.
 */
#[ORM\Entity(repositoryClass: LoginLinkRepository::class)]
class LoginLink
{
    #[ORM\Id]
    #[ORM\Column(length: 64)]
    private string $token;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column]
    private \DateTimeImmutable $expiresAt;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $usedAt = null;

    public function __construct(User $user, \DateTimeImmutable $expiresAt)
    {
        $this->token = bin2hex(random_bytes(32));
        $this->user = $user;
        $this->expiresAt = $expiresAt;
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

    public function getToken(): string
    {
        return $this->token;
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
