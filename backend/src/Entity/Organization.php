<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Entity\Embeddable\Subscription;
use App\Enum\Role;
use App\Enum\Tier;
use App\Repository\OrganizationRepository;
use App\State\OrganizationCreationProcessor;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity(repositoryClass: OrganizationRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Structure qui mobilise des bénévoles : association, collectivité, collectif… Front : `Organisation`.

        - Regroupe ses pôles (`Team`), son référentiel de compétences (`Skill`), ses membres (`Membership`), ses événements et ses liens d'invitation.
        - L'abonnement (`subscription`) fixe le plafond de bénévoles actifs et le quota de SMS. Il est en lecture seule.
        - Plafond atteint : l'ajout d'un bénévole est refusé *(à implémenter)*. Un plafond à `0` signifie « illimité ».
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)", processor: OrganizationCreationProcessor::class), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'name', description: "Nom de l'organisation. Front : `nom`.", example: 'Festival des Lumières')]
#[ApiProperty(property: 'type', description: 'Nature juridique : `association`, `collectivite`, `collectif` ou `autre`.', example: 'association')]
#[ApiProperty(property: 'logoUrl', description: 'URL du logo.')]
#[ApiProperty(property: 'rna', description: 'Numéro RNA (associations), ex. W751234567.')]
#[ApiProperty(property: 'siren', description: 'Numéro SIREN (9 chiffres).')]
#[ApiProperty(property: 'privacyNotice', description: "Notice d'information RGPD affichée au bénévole lors de son inscription (EF-33). Front : `notice`.")]
#[ApiProperty(property: 'retentionMonths', description: "Durée de conservation des données d'un bénévole inactif avant anonymisation, en mois (EF-35). 36 par défaut. Front : `dureeConservationMois`.", example: 36)]
#[ApiProperty(property: 'createdAt', description: 'Date de création. Front : `creeLe`.')]
#[ApiProperty(property: 'subscription', description: 'Abonnement en cours (palier, plafonds, consommation SMS). Lecture seule. Front : `abonnement`.', writable: false)]
#[ApiProperty(property: 'premium', description: 'Vrai si le palier est `premium`.')]
#[ApiProperty(property: 'teams', description: "Pôles de l'organisation.")]
#[ApiProperty(property: 'skills', description: "Référentiel de compétences de l'organisation (EF-06).")]
#[ApiProperty(property: 'memberships', description: "Membres de l'organisation, avec leur rôle.")]
#[ApiProperty(property: 'events', description: "Événements de l'organisation.")]
#[ApiProperty(property: 'invitationLinks', description: "Liens d'invitation de l'organisation.")]
class Organization
{
    public const array TYPES = ['association', 'collectivite', 'collectif', 'autre'];

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $name;

    /** association | collectivite | collectif | autre */
    #[ORM\Column(length: 50)]
    #[Assert\Choice(choices: self::TYPES)]
    private string $type;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $logoUrl = null;

    #[ORM\Column(length: 20, nullable: true)]
    private ?string $rna = null;

    #[ORM\Column(length: 20, nullable: true)]
    #[Assert\Regex(pattern: '/^\d{9}$/', message: 'Le SIREN comporte 9 chiffres.')]
    private ?string $siren = null;

    /** Notice d'information RGPD affichée à l'inscription (EF-33). */
    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $privacyNotice = null;

    /** Durée avant anonymisation, en mois (EF-35). */
    #[ORM\Column]
    #[Assert\Positive]
    private int $retentionMonths = 36;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    #[ORM\Embedded(class: Subscription::class)]
    private Subscription $subscription;

    /** @var Collection<int, Team> */
    #[ORM\OneToMany(targetEntity: Team::class, mappedBy: 'organization', cascade: ['persist'], orphanRemoval: true)]
    private Collection $teams;

    /** @var Collection<int, Skill> */
    #[ORM\OneToMany(targetEntity: Skill::class, mappedBy: 'organization', cascade: ['persist'], orphanRemoval: true)]
    private Collection $skills;

    /** @var Collection<int, Membership> */
    #[ORM\OneToMany(targetEntity: Membership::class, mappedBy: 'organization', orphanRemoval: true)]
    private Collection $memberships;

    /** @var Collection<int, Event> */
    #[ORM\OneToMany(targetEntity: Event::class, mappedBy: 'organization')]
    private Collection $events;

    /** @var Collection<int, InvitationLink> */
    #[ORM\OneToMany(targetEntity: InvitationLink::class, mappedBy: 'organization', cascade: ['persist'], orphanRemoval: true)]
    private Collection $invitationLinks;

    public function __construct(string $name, string $type)
    {
        $this->id = Uuid::v7();
        $this->name = $name;
        $this->type = $type;
        $this->createdAt = new \DateTimeImmutable();
        $this->subscription = new Subscription();
        $this->teams = new ArrayCollection();
        $this->skills = new ArrayCollection();
        $this->memberships = new ArrayCollection();
        $this->events = new ArrayCollection();
        $this->invitationLinks = new ArrayCollection();
    }

    public function isPremium(): bool
    {
        return Tier::Premium === $this->subscription->getTier();
    }

    public function countActiveVolunteers(): int
    {
        return $this->memberships
            ->filter(static fn (Membership $m) => Role::Volunteer === $m->getRole() && !$m->getUser()->isDeleted())
            ->count();
    }

    /**
     * @throws \DomainException si le plafond de bénévoles actifs de l'abonnement est atteint
     */
    public function checkVolunteerLimit(): void
    {
        $max = $this->subscription->getMaxActiveVolunteers();

        if ($max > 0 && $this->countActiveVolunteers() >= $max) {
            throw new \DomainException(sprintf('Limite de %d bénévoles actifs atteinte pour cet abonnement.', $max));
        }
    }

    public function generateInvitationLink(string $label, \DateTimeImmutable $expiresAt, ?Event $event = null): InvitationLink
    {
        $link = new InvitationLink($this, $label, $expiresAt, $event);
        $this->invitationLinks->add($link);

        return $link;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): static
    {
        $this->name = $name;

        return $this;
    }

    public function getType(): string
    {
        return $this->type;
    }

    public function setType(string $type): static
    {
        $this->type = $type;

        return $this;
    }

    public function getLogoUrl(): ?string
    {
        return $this->logoUrl;
    }

    public function setLogoUrl(?string $logoUrl): static
    {
        $this->logoUrl = $logoUrl;

        return $this;
    }

    public function getRna(): ?string
    {
        return $this->rna;
    }

    public function setRna(?string $rna): static
    {
        $this->rna = $rna;

        return $this;
    }

    public function getSiren(): ?string
    {
        return $this->siren;
    }

    public function setSiren(?string $siren): static
    {
        $this->siren = $siren;

        return $this;
    }

    public function getPrivacyNotice(): ?string
    {
        return $this->privacyNotice;
    }

    public function setPrivacyNotice(?string $privacyNotice): static
    {
        $this->privacyNotice = $privacyNotice;

        return $this;
    }

    public function getRetentionMonths(): int
    {
        return $this->retentionMonths;
    }

    public function setRetentionMonths(int $retentionMonths): static
    {
        $this->retentionMonths = $retentionMonths;

        return $this;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getSubscription(): Subscription
    {
        return $this->subscription;
    }

    /** @return Collection<int, Team> */
    public function getTeams(): Collection
    {
        return $this->teams;
    }

    /** @return Collection<int, Skill> */
    public function getSkills(): Collection
    {
        return $this->skills;
    }

    /** @return Collection<int, Membership> */
    public function getMemberships(): Collection
    {
        return $this->memberships;
    }

    /** @return Collection<int, Event> */
    public function getEvents(): Collection
    {
        return $this->events;
    }

    /** @return Collection<int, InvitationLink> */
    public function getInvitationLinks(): Collection
    {
        return $this->invitationLinks;
    }
}
