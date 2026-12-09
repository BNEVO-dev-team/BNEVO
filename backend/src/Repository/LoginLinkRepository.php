<?php

namespace App\Repository;

use App\Entity\LoginLink;
use App\Security\SecretToken;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<LoginLink>
 */
class LoginLinkRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, LoginLink::class);
    }

    /**
     * Consomme le lien dont le jeton en clair est donné, en une seule requête UPDATE conditionnelle :
     * deux requêtes simultanées avec le même jeton ne peuvent pas ouvrir deux sessions.
     *
     * @return LoginLink|null le lien consommé, ou null s'il est inconnu, expiré ou déjà utilisé
     */
    public function consume(#[\SensitiveParameter] string $plainToken, ?\DateTimeImmutable $now = null): ?LoginLink
    {
        $now ??= new \DateTimeImmutable();
        $hash = SecretToken::hash($plainToken);

        $updated = $this->getEntityManager()->createQuery(
            'UPDATE '.LoginLink::class.' l SET l.usedAt = :now
             WHERE l.tokenHash = :hash AND l.usedAt IS NULL AND l.expiresAt > :now'
        )
            ->setParameter('now', $now)
            ->setParameter('hash', $hash)
            ->execute();

        if (1 !== $updated) {
            return null;
        }

        $link = $this->find($hash);
        if (null !== $link) {
            // L'UPDATE DQL contourne l'unité de travail : on resynchronise l'instance éventuellement en mémoire.
            $this->getEntityManager()->refresh($link);
        }

        return $link;
    }

    /** Raison de l'échec, pour un message d'erreur utile au front (le jeton reste secret). */
    public function failureReason(#[\SensitiveParameter] string $plainToken, ?\DateTimeImmutable $now = null): string
    {
        $link = $this->find(SecretToken::hash($plainToken));

        return match (true) {
            null === $link => 'introuvable',
            null !== $link->getUsedAt() => 'utilise',
            default => 'expire',
        };
    }

    /** Supprime les liens expirés depuis plus d'un jour. */
    public function purgeExpired(?\DateTimeImmutable $now = null): int
    {
        return $this->getEntityManager()->createQuery('DELETE FROM '.LoginLink::class.' l WHERE l.expiresAt < :limit')
            ->setParameter('limit', ($now ?? new \DateTimeImmutable())->modify('-1 day'))
            ->execute();
    }
}
