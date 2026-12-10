<?php

namespace App\Security\Voter;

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
use App\Security\OwnershipResolver;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * Droits sur les ressources de l'API, selon le rôle du membre dans l'organisation dont dépend la ressource
 * (OwnershipResolver) et selon la propriété des données personnelles.
 *
 * - organizer : gère tout dans son organisation ;
 * - team_lead : gère les créneaux et inscriptions de son pôle, voit les bénévoles de l'organisation ;
 * - volunteer : voit l'organisation, gère ses propres données (inscriptions, disponibilités, compétences…) ;
 * - observer  : lecture seule.
 *
 * Tout ce qui n'est pas explicitement accordé est refusé.
 *
 * @extends Voter<string, object>
 */
final class ResourceVoter extends Voter
{
    /** Lire la ressource. */
    public const string VIEW = 'VIEW';
    /** Créer la ressource (évalué après désérialisation, sur l'objet à enregistrer). */
    public const string CREATE = 'CREATE';
    /** Modifier la ressource. */
    public const string EDIT = 'EDIT';
    /** Supprimer la ressource. */
    public const string DELETE = 'DELETE';
    /** Valider une compétence ou une autorisation parentale. */
    public const string VALIDATE = 'VALIDATE';
    /** Masquer un message du fil. */
    public const string MODERATE = 'MODERATE';
    /** Fixer l'état d'une inscription (confirmer, pointer, liste d'attente…). */
    public const string MANAGE = 'MANAGE';
    /** Voir les coordonnées (email, mobile) d'un utilisateur. */
    public const string VIEW_CONTACT = 'VIEW_CONTACT';

    private const array ATTRIBUTES = [self::VIEW, self::CREATE, self::EDIT, self::DELETE, self::VALIDATE, self::MODERATE, self::MANAGE, self::VIEW_CONTACT];

    public function __construct(private readonly OwnershipResolver $ownership)
    {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return \in_array($attribute, self::ATTRIBUTES, true) && \is_object($subject);
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token, ?Vote $vote = null): bool
    {
        $user = $token->getUser();
        if (!$user instanceof User || $user->isDeleted()) {
            return false;
        }

        // Une ressource ne peut pas pointer vers une autre organisation que la sienne.
        if (\in_array($attribute, [self::CREATE, self::EDIT], true) && !$this->linksStayInOrganization($subject)) {
            $vote?->addReason('La ressource fait référence à une autre organisation.');

            return false;
        }

        return match ($attribute) {
            self::VIEW => $this->canView($user, $subject),
            self::CREATE => $this->canCreate($user, $subject),
            self::EDIT => $this->canEdit($user, $subject),
            self::DELETE => $this->canDelete($user, $subject),
            self::VALIDATE => $this->canValidate($user, $subject),
            self::MODERATE => $subject instanceof Message && $this->leads($user, $subject->getEvent()->getOrganization(), $subject->getTeam()),
            self::MANAGE => $subject instanceof Assignment && $this->leads($user, $this->org($subject), $subject->getShift()->getTeam()),
            self::VIEW_CONTACT => $subject instanceof User && $this->canViewContact($user, $subject),
            default => false,
        };
    }

    private function canView(User $user, object $subject): bool
    {
        $org = $this->org($subject);

        return match (true) {
            $subject instanceof Organization,
            $subject instanceof Team,
            $subject instanceof Skill,
            $subject instanceof Event,
            $subject instanceof Shift,
            $subject instanceof Attachment,
            $subject instanceof ActionPoint,
            $subject instanceof Membership,
            $subject instanceof ReplacementRequest => $this->isMember($user, $org),

            // Un message masqué reste visible de son auteur et de l'encadrement (même règle que les listes).
            $subject instanceof Message => $this->isMember($user, $org)
                && (!$subject->isHidden() || $subject->getAuthor() === $user || $this->hasRole($user, $org, Role::Organizer, Role::TeamLead)),

            // Les liens d'invitation sont des secrets : réservés à ceux qui invitent.
            $subject instanceof InvitationLink => $this->hasRole($user, $org, Role::Organizer, Role::TeamLead),
            $subject instanceof AuditEntry => $this->hasRole($user, $org, Role::Organizer),

            // Données personnelles rattachées à une organisation : la personne, et l'encadrement.
            $subject instanceof Assignment,
            $subject instanceof Solicitation,
            $subject instanceof SatisfactionResponse,
            $subject instanceof VolunteerSkill => $this->isOwner($user, $subject) || $this->oversees($user, $org),

            // Disponibilités : la personne, et ceux qui la planifient.
            $subject instanceof RecurringSlot,
            $subject instanceof AvailabilityException => $this->isOwner($user, $subject) || $this->plansFor($user, $subject->getUser()),

            $subject instanceof Device,
            $subject instanceof Notification => $this->isOwner($user, $subject),

            $subject instanceof User => $subject === $user || $this->sharesOrganization($user, $subject),

            default => false,
        };
    }

    private function canCreate(User $user, object $subject): bool
    {
        $org = $this->org($subject);

        return match (true) {
            // Toute personne connectée peut créer une association ; elle en devient organisatrice.
            $subject instanceof Organization => true,

            $subject instanceof Team,
            $subject instanceof Skill,
            $subject instanceof Event,
            $subject instanceof Attachment,
            $subject instanceof ActionPoint,
            $subject instanceof InvitationLink => $this->hasRole($user, $org, Role::Organizer),

            // Le constructeur de Membership l'ajoute déjà aux appartenances de l'utilisateur : on l'écarte,
            // sinon on pourrait s'auto-proclamer organisateur d'une organisation.
            $subject instanceof Membership => $this->isOrganizerIgnoring($user, $org, $subject),

            $subject instanceof Shift => $this->leads($user, $org, $subject->getTeam()),

            // Inscription : soi-même (si on participe à l'organisation), ou par l'encadrement du pôle.
            // Le bénévole inscrit doit être membre de l'organisation.
            $subject instanceof Assignment => $this->participates($subject->getVolunteer(), $org)
                && ($subject->getVolunteer() === $user || $this->leads($user, $org, $subject->getShift()->getTeam())),

            $subject instanceof Message => $subject->getAuthor() === $user && $this->participates($user, $org),
            $subject instanceof SatisfactionResponse => $subject->getUser() === $user && $this->participates($user, $org),

            // Compétence déclarée par le bénévole, ou ajoutée par l'organisateur.
            $subject instanceof VolunteerSkill => ($this->isOwner($user, $subject) && $this->isMember($user, $org))
                || ($this->hasRole($user, $org, Role::Organizer) && $this->isMember($subject->getUser(), $org)),

            $subject instanceof RecurringSlot,
            $subject instanceof AvailabilityException => $this->isOwner($user, $subject),

            default => false,
        };
    }

    private function canEdit(User $user, object $subject): bool
    {
        $org = $this->org($subject);

        return match (true) {
            $subject instanceof Organization,
            $subject instanceof Team,
            $subject instanceof Skill,
            $subject instanceof Event,
            $subject instanceof Attachment,
            $subject instanceof ActionPoint,
            $subject instanceof InvitationLink,
            $subject instanceof Membership => $this->hasRole($user, $org, Role::Organizer),

            $subject instanceof Shift => $this->leads($user, $org, $subject->getTeam()),

            // L'auteur modifie son message ; l'encadrement peut le masquer (champ protégé par MODERATE).
            $subject instanceof Message => ($subject->getAuthor() === $user && $this->participates($user, $org))
                || $this->leads($user, $org, $subject->getTeam()),

            $subject instanceof VolunteerSkill => $this->isOwner($user, $subject) || $this->hasRole($user, $org, Role::Organizer),

            $subject instanceof RecurringSlot,
            $subject instanceof AvailabilityException => $this->isOwner($user, $subject),

            $subject instanceof User => $subject === $user,

            default => false,
        };
    }

    private function canDelete(User $user, object $subject): bool
    {
        return match (true) {
            // Quitter une organisation : on peut supprimer sa propre appartenance.
            $subject instanceof Membership => $this->isOwner($user, $subject) || $this->canEdit($user, $subject),
            // Déconnecter un appareil.
            $subject instanceof Device => $this->isOwner($user, $subject),
            $subject instanceof User => false,
            default => $this->canEdit($user, $subject),
        };
    }

    private function canValidate(User $user, object $subject): bool
    {
        return match (true) {
            $subject instanceof VolunteerSkill => $this->hasRole($user, $this->org($subject), Role::Organizer),
            // Autorisation parentale : un organisateur d'une organisation dont le mineur est membre.
            $subject instanceof User => $this->hasRoleInOrganizationOf($user, $subject, Role::Organizer),
            default => false,
        };
    }

    /**
     * Coordonnées : la personne elle-même, et l'encadrement (organisateur, chef de pôle) de ses organisations.
     * Un compte qui n'appartient encore à aucune organisation n'est lisible (VIEW) que par lui-même,
     * sauf dans la réponse à sa création : celui qui vient de le créer y retrouve ce qu'il a saisi.
     */
    private function canViewContact(User $user, User $subject): bool
    {
        return $subject === $user
            || $subject->getMemberships()->isEmpty()
            || $this->hasRoleInOrganizationOf($user, $subject, Role::Organizer, Role::TeamLead);
    }

    private function linksStayInOrganization(object $subject): bool
    {
        $org = $this->org($subject);
        foreach ($this->ownership->linkedOrganizationsOf($subject) as $linked) {
            if ($linked !== $org) {
                return false;
            }
        }

        return true;
    }

    private function org(object $subject): ?Organization
    {
        return $this->ownership->organizationOf($subject);
    }

    private function isOwner(User $user, object $subject): bool
    {
        return $this->ownership->ownerOf($subject) === $user;
    }

    private function isMember(User $user, ?Organization $org): bool
    {
        return null !== $org && null !== $user->getMembershipIn($org);
    }

    private function hasRole(User $user, ?Organization $org, Role ...$roles): bool
    {
        $role = null !== $org ? $user->getMembershipIn($org)?->getRole() : null;

        return null !== $role && \in_array($role, $roles, true);
    }

    /** Organisateur de l'organisation, sans tenir compte de l'appartenance `$ignored` (en cours de création). */
    private function isOrganizerIgnoring(User $user, ?Organization $org, Membership $ignored): bool
    {
        foreach ($user->getMemberships() as $membership) {
            if ($membership !== $ignored && $membership->getOrganization() === $org && $membership->isOrganizer()) {
                return true;
            }
        }

        return false;
    }

    /** Membre qui participe (tout rôle sauf observateur, en lecture seule). */
    private function participates(User $user, ?Organization $org): bool
    {
        return $this->hasRole($user, $org, Role::Organizer, Role::TeamLead, Role::Volunteer);
    }

    /** Encadrement en lecture : organisateur, chef de pôle, observateur. */
    private function oversees(User $user, ?Organization $org): bool
    {
        return $this->hasRole($user, $org, Role::Organizer, Role::TeamLead, Role::Observer);
    }

    /**
     * Organisateur, ou chef du pôle concerné. Sans pôle précisé (ex. message adressé à tout l'événement),
     * n'importe quel chef de pôle de l'organisation.
     */
    private function leads(User $user, ?Organization $org, ?Team $team): bool
    {
        $membership = null !== $org ? $user->getMembershipIn($org) : null;
        if (null === $membership) {
            return false;
        }

        return match ($membership->getRole()) {
            Role::Organizer => true,
            Role::TeamLead => null === $team || $membership->getTeam() === $team,
            default => false,
        };
    }

    /** L'utilisateur organise ou encadre une organisation dont `$person` est membre. */
    private function plansFor(User $user, User $person): bool
    {
        return $this->hasRoleInOrganizationOf($user, $person, Role::Organizer, Role::TeamLead);
    }

    private function hasRoleInOrganizationOf(User $user, User $person, Role ...$roles): bool
    {
        foreach ($person->getMemberships() as $membership) {
            if ($this->hasRole($user, $membership->getOrganization(), ...$roles)) {
                return true;
            }
        }

        return false;
    }

    private function sharesOrganization(User $user, User $other): bool
    {
        foreach ($other->getMemberships() as $membership) {
            if ($this->isMember($user, $membership->getOrganization())) {
                return true;
            }
        }

        return false;
    }
}
