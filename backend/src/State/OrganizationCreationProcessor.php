<?php

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Membership;
use App\Entity\Organization;
use App\Entity\User;
use App\Enum\Role;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Création d'une organisation : la personne qui la crée en devient organisatrice,
 * sinon personne n'aurait le droit de la gérer.
 *
 * @implements ProcessorInterface<Organization, Organization>
 */
final readonly class OrganizationCreationProcessor implements ProcessorInterface
{
    /** @param ProcessorInterface<Organization, Organization> $persist */
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.persist_processor')]
        private ProcessorInterface $persist,
        private Security $security,
        private EntityManagerInterface $em,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Organization
    {
        $user = $this->security->getUser();
        if ($data instanceof Organization && $user instanceof User) {
            $this->em->persist(new Membership($user, $data, Role::Organizer));
        }

        return $this->persist->process($data, $operation, $uriVariables, $context);
    }
}
