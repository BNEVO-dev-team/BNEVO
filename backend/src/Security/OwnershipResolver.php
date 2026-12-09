<?php

namespace App\Security;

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

/**
 * Rattache chaque ressource à ce qui détermine qui peut y accéder :
 * - l'organisation dont elle dépend (droits selon le rôle du membre) ;
 * - l'utilisateur à qui elle appartient personnellement (droits du propriétaire).
 */
final class OwnershipResolver
{
    public function organizationOf(object $subject): ?Organization
    {
        return match (true) {
            $subject instanceof Organization => $subject,
            $subject instanceof Team,
            $subject instanceof Skill,
            $subject instanceof Membership,
            $subject instanceof Event,
            $subject instanceof InvitationLink,
            $subject instanceof AuditEntry => $subject->getOrganization(),
            $subject instanceof Shift,
            $subject instanceof Attachment,
            $subject instanceof ActionPoint,
            $subject instanceof Message,
            $subject instanceof SatisfactionResponse => $subject->getEvent()->getOrganization(),
            $subject instanceof Assignment,
            $subject instanceof ReplacementRequest => $subject->getShift()->getEvent()->getOrganization(),
            $subject instanceof Solicitation => $subject->getRequest()->getShift()->getEvent()->getOrganization(),
            // VolunteerSkill : la compétence appartient au référentiel d'une organisation, qui la valide.
            $subject instanceof VolunteerSkill => $subject->getSkill()->getOrganization(),
            default => null,
        };
    }

    /**
     * Organisations des ressources liées : elles doivent toutes être celle de la ressource,
     * sinon on pourrait rattacher un objet à une organisation dont on n'est pas membre
     * (ex. un créneau de son événement placé dans le pôle d'une autre association).
     *
     * @return list<Organization>
     */
    public function linkedOrganizationsOf(object $subject): array
    {
        $linked = match (true) {
            $subject instanceof Shift => [$subject->getTeam()->getOrganization(), $subject->getActionPoint()?->getEvent()->getOrganization()],
            $subject instanceof Membership,
            $subject instanceof Message => [$subject->getTeam()?->getOrganization()],
            $subject instanceof InvitationLink => [$subject->getEvent()?->getOrganization()],
            default => [],
        };

        return array_values(array_filter($linked));
    }

    /** Pôle concerné, pour les droits limités d'un chef de pôle. */
    public function teamOf(object $subject): ?Team
    {
        return match (true) {
            $subject instanceof Team => $subject,
            $subject instanceof Shift => $subject->getTeam(),
            $subject instanceof Assignment,
            $subject instanceof ReplacementRequest => $subject->getShift()->getTeam(),
            $subject instanceof Solicitation => $subject->getRequest()->getShift()->getTeam(),
            $subject instanceof Message => $subject->getTeam(),
            default => null,
        };
    }

    /** Utilisateur propriétaire de la donnée personnelle, ou null si la ressource n'est pas personnelle. */
    public function ownerOf(object $subject): ?User
    {
        return match (true) {
            $subject instanceof User => $subject,
            $subject instanceof RecurringSlot,
            $subject instanceof AvailabilityException,
            $subject instanceof Device,
            $subject instanceof Notification,
            $subject instanceof VolunteerSkill,
            $subject instanceof Membership,
            $subject instanceof SatisfactionResponse => $subject->getUser(),
            $subject instanceof Assignment,
            $subject instanceof Solicitation => $subject->getVolunteer(),
            $subject instanceof Message => $subject->getAuthor(),
            default => null,
        };
    }
}
