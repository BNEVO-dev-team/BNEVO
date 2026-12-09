<?php

namespace App\Security;

use ApiPlatform\Doctrine\Orm\Extension\QueryCollectionExtensionInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\ActionPoint;
use App\Entity\Assignment;
use App\Entity\Attachment;
use App\Entity\AuditEntry;
use App\Entity\AvailabilityException;
use App\Entity\Device;
use App\Entity\Event;
use App\Entity\InvitationLink;
use App\Entity\Membership;
use App\Entity\Message;
use App\Entity\Notification;
use App\Entity\Organization;
use App\Entity\RecurringSlot;
use App\Entity\ReplacementRequest;
use App\Entity\SatisfactionResponse;
use App\Entity\Shift;
use App\Entity\Skill;
use App\Entity\Solicitation;
use App\Entity\Team;
use App\Entity\User;
use App\Entity\VolunteerSkill;
use App\Enum\Role;
use Doctrine\ORM\QueryBuilder;
use Symfony\Bundle\SecurityBundle\Security;

/**
 * Restreint chaque liste (GetCollection) aux éléments que l'utilisateur a le droit de voir,
 * avec les mêmes règles que ResourceVoter::VIEW : les organisations dont il est membre,
 * et ses propres données personnelles.
 *
 * Une ressource exposée en liste sans règle ici renvoie une liste vide (refus par défaut).
 */
final readonly class OrganizationScopeExtension implements QueryCollectionExtensionInterface
{
    private const array ALL_ROLES = [Role::Organizer, Role::TeamLead, Role::Volunteer, Role::Observer];
    private const array OVERSIGHT_ROLES = [Role::Organizer, Role::TeamLead, Role::Observer];
    private const array PLANNING_ROLES = [Role::Organizer, Role::TeamLead];

    public function __construct(private Security $security)
    {
    }

    public function applyToCollection(QueryBuilder $qb, QueryNameGeneratorInterface $names, string $resourceClass, ?Operation $operation = null, array $context = []): void
    {
        $user = $this->security->getUser();
        if (!$user instanceof User) {
            $qb->andWhere('1 = 0');

            return;
        }

        $root = $qb->getRootAliases()[0];
        $me = $names->generateParameterName('me');
        $qb->setParameter($me, $user->getId(), 'uuid');

        // Chemin DQL vers l'organisation de la ressource.
        $orgPath = match ($resourceClass) {
            Organization::class => "$root.id",
            Team::class, Skill::class, Membership::class, Event::class, InvitationLink::class, AuditEntry::class => "$root.organization",
            Shift::class, Attachment::class, ActionPoint::class, Message::class, SatisfactionResponse::class => $this->join($qb, $names, "$root.event").'.organization',
            Assignment::class, ReplacementRequest::class => $this->join($qb, $names, $this->join($qb, $names, "$root.shift").'.event').'.organization',
            Solicitation::class => $this->join($qb, $names, $this->join($qb, $names, $this->join($qb, $names, "$root.request").'.shift').'.event').'.organization',
            VolunteerSkill::class => $this->join($qb, $names, "$root.skill").'.organization',
            default => null,
        };

        $condition = match ($resourceClass) {
            Organization::class, Team::class, Skill::class, Event::class, Shift::class,
            Attachment::class, ActionPoint::class, Membership::class, ReplacementRequest::class => $this->orgIn($qb, $names, $orgPath, self::ALL_ROLES, $me),

            Message::class => $qb->expr()->andX(
                $this->orgIn($qb, $names, $orgPath, self::ALL_ROLES, $me),
                $qb->expr()->orX("$root.hidden = false", "$root.author = :$me", $this->orgIn($qb, $names, $orgPath, self::PLANNING_ROLES, $me)),
            ),

            InvitationLink::class => $this->orgIn($qb, $names, $orgPath, self::PLANNING_ROLES, $me),
            AuditEntry::class => $this->orgIn($qb, $names, $orgPath, [Role::Organizer], $me),

            Assignment::class, Solicitation::class => $qb->expr()->orX("$root.volunteer = :$me", $this->orgIn($qb, $names, $orgPath, self::OVERSIGHT_ROLES, $me)),
            SatisfactionResponse::class, VolunteerSkill::class => $qb->expr()->orX("$root.user = :$me", $this->orgIn($qb, $names, $orgPath, self::OVERSIGHT_ROLES, $me)),

            RecurringSlot::class, AvailabilityException::class => $qb->expr()->orX(
                "$root.user = :$me",
                "$root.user IN (".$this->membersOf($qb, $names, self::PLANNING_ROLES, $me).')',
            ),

            Device::class, Notification::class => "$root.user = :$me",

            User::class => $qb->expr()->orX("$root.id = :$me", "$root.id IN (".$this->membersOf($qb, $names, self::ALL_ROLES, $me).')'),

            default => '1 = 0',
        };

        $qb->andWhere($condition);
    }

    private function join(QueryBuilder $qb, QueryNameGeneratorInterface $names, string $path): string
    {
        $alias = $names->generateJoinAlias(str_replace('.', '_', $path));
        $qb->innerJoin($path, $alias);

        return $alias;
    }

    /**
     * Condition « l'organisation de la ressource fait partie de celles où j'ai l'un de ces rôles ».
     *
     * @param list<Role> $roles
     */
    private function orgIn(QueryBuilder $qb, QueryNameGeneratorInterface $names, string $orgPath, array $roles, string $me): string
    {
        $m = $names->generateJoinAlias('my_membership');
        $rolesParam = $names->generateParameterName('roles');
        $qb->setParameter($rolesParam, array_map(static fn (Role $r) => $r->value, $roles));

        return "$orgPath IN (SELECT IDENTITY($m.organization) FROM ".Membership::class." $m WHERE $m.user = :$me AND $m.role IN (:$rolesParam))";
    }

    /**
     * Sous-requête des utilisateurs membres d'une organisation où j'ai l'un de ces rôles.
     *
     * @param list<Role> $roles
     */
    private function membersOf(QueryBuilder $qb, QueryNameGeneratorInterface $names, array $roles, string $me): string
    {
        $theirs = $names->generateJoinAlias('their_membership');

        return "SELECT IDENTITY($theirs.user) FROM ".Membership::class." $theirs WHERE ".$this->orgIn($qb, $names, "$theirs.organization", $roles, $me);
    }

}
