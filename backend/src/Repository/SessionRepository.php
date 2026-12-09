<?php

namespace App\Repository;

use App\Entity\Session;
use App\Security\SecretToken;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Session>
 */
class SessionRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Session::class);
    }

    /** Session non expirée correspondant au jeton en clair présenté par le client. */
    public function findActiveByToken(#[\SensitiveParameter] string $plainToken, ?\DateTimeImmutable $now = null): ?Session
    {
        $session = $this->findOneBy(['tokenHash' => SecretToken::hash($plainToken)]);

        return null !== $session && !$session->isExpired($now) ? $session : null;
    }

    /** Supprime les sessions expirées. */
    public function purgeExpired(?\DateTimeImmutable $now = null): int
    {
        return $this->getEntityManager()->createQuery('DELETE FROM '.Session::class.' s WHERE s.expiresAt <= :now')
            ->setParameter('now', $now ?? new \DateTimeImmutable())
            ->execute();
    }
}
