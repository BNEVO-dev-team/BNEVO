<?php

namespace App\Repository;

use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<User>
 */
class UserRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, User::class);
    }

    /**
     * Compte actif identifié par son email ou son mobile, comme `demanderLienConnexion` côté front :
     * email sans tenir compte de la casse, mobile sans les espaces.
     */
    public function findOneByLoginIdentifier(string $identifier): ?User
    {
        $identifier = trim($identifier);
        if ('' === $identifier) {
            return null;
        }

        $qb = $this->createQueryBuilder('u')->andWhere('u.deleted = false')->setMaxResults(1);

        if (str_contains($identifier, '@')) {
            $qb->andWhere('LOWER(u.email) = :email')->setParameter('email', mb_strtolower($identifier));
        } else {
            $qb->andWhere('u.mobile = :mobile')->setParameter('mobile', User::normalizeMobile($identifier));
        }

        return $qb->getQuery()->getOneOrNullResult();
    }
}
