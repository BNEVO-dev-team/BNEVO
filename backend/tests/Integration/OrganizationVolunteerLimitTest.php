<?php

namespace App\Tests\Integration;

use App\Entity\Membership;
use App\Entity\Organization;
use App\Entity\User;
use App\Enum\Role;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;

/**
 * Plafond de bénévoles actifs de l'abonnement, sur des membres rechargés depuis la base
 * (un Membership ne s'ajoute pas lui-même à Organization::memberships en mémoire).
 */
final class OrganizationVolunteerLimitTest extends KernelTestCase
{
    private EntityManagerInterface $em;

    protected function setUp(): void
    {
        self::bootKernel();
        $this->em = static::getContainer()->get(EntityManagerInterface::class);
    }

    public function testLimitReached(): void
    {
        $organization = $this->organizationWithMembers(2, [Role::Volunteer, Role::Volunteer]);

        $this->expectException(\DomainException::class);
        $this->expectExceptionMessage('Limite de 2 bénévoles actifs atteinte');
        $organization->checkVolunteerLimit();
    }

    public function testBelowTheLimit(): void
    {
        $organization = $this->organizationWithMembers(2, [Role::Volunteer]);

        $organization->checkVolunteerLimit();

        self::assertSame(1, $organization->countActiveVolunteers());
    }

    public function testOnlyVolunteersCount(): void
    {
        $organization = $this->organizationWithMembers(1, [Role::Organizer, Role::TeamLead, Role::Observer]);

        $organization->checkVolunteerLimit();

        self::assertSame(0, $organization->countActiveVolunteers());
    }

    public function testDeletedAccountsDoNotCount(): void
    {
        $organization = $this->organizationWithMembers(1, [Role::Volunteer], deleteFirstUser: true);

        $organization->checkVolunteerLimit();

        self::assertSame(0, $organization->countActiveVolunteers());
    }

    public function testZeroMeansUnlimited(): void
    {
        $organization = $this->organizationWithMembers(0, array_fill(0, 5, Role::Volunteer));

        $organization->checkVolunteerLimit();

        self::assertSame(5, $organization->countActiveVolunteers());
    }

    /** @param list<Role> $roles */
    private function organizationWithMembers(int $max, array $roles, bool $deleteFirstUser = false): Organization
    {
        $organization = new Organization('Festival', 'association');
        $organization->getSubscription()->setMaxActiveVolunteers($max);
        $this->em->persist($organization);

        foreach ($roles as $i => $role) {
            $user = new User('Bénévole', (string) $i);
            if ($deleteFirstUser && 0 === $i) {
                $user->deleteAccount();
            }
            $this->em->persist($user);
            $this->em->persist(new Membership($user, $organization, $role));
        }
        $this->em->flush();
        $this->em->clear();

        return $this->em->find(Organization::class, $organization->getId());
    }
}
