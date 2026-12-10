<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Entity\Embeddable\ParentalConsent;
use App\Repository\UserRepository;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Bridge\Doctrine\Validator\Constraints\UniqueEntity;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity(repositoryClass: UserRepository::class)]
#[ORM\Table(name: 'app_user')] // « user » est un mot réservé PostgreSQL
#[UniqueEntity(fields: ['email'], message: 'Un compte existe déjà avec cet email.')]
#[ApiResource(
    description: <<<'MD'
        Personne qui a un compte : bénévole, chef de pôle, organisateur ou observateur. Front : `User`.

        - Le rôle n'est pas porté par l'utilisateur mais par son `Membership` dans chaque organisation.
        - Connexion sans mot de passe, par lien magique envoyé par email ou SMS (EF-03).
        - **Mineurs** (EF-05) : pas de date de naissance, seulement `isAdult`. Un mineur doit fournir une autorisation parentale validée ; sans elle, ses inscriptions restent `pending` *(à implémenter)*. Les créneaux `adultsOnly` lui sont fermés.
        - **Double authentification** obligatoire pour les organisateurs (EF-04) *(à implémenter)*.
        - **RGPD** : la suppression du compte est une anonymisation (EF-34) : nom remplacé, coordonnées, compétences, disponibilités et appareils effacés ; l'historique est gardé pour les statistiques. Pas de `DELETE` ici : opération dédiée *(à implémenter)*, comme l'export des données (`User::exportData()`).
        - Anonymisation automatique après `Organization.retentionMonths` mois sans participation (EF-35) *(à implémenter)*.
        - Disponibilités (EF-07) : plages récurrentes (`RecurringSlot`), jours d'exception (`AvailabilityException`) et créneaux choisis par événement (`availabilityByEvent`). Sans plage déclarée, le bénévole est considéré disponible.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(), new Patch(security: "is_granted('EDIT', object) or is_granted('VALIDATE', object)", securityPostDenormalize: "is_granted('EDIT', object) or is_granted('VALIDATE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'firstName', description: 'Prénom. Front : `prenom`.', example: 'Camille', securityPostDenormalize: self::SELF_ONLY, extraProperties: self::DENY_LOUDLY)]
#[ApiProperty(property: 'lastName', description: 'Nom. Front : `nom`.', example: 'Martin', securityPostDenormalize: self::SELF_ONLY, extraProperties: self::DENY_LOUDLY)]
#[ApiProperty(property: 'email', description: 'Email, unique (enregistré en minuscules). Facultatif si un mobile est renseigné. Visible seulement de la personne et de l\'encadrement (organisateurs, chefs de pôle) de ses organisations.', example: 'camille.martin@example.org', security: "object == null or is_granted('VIEW_CONTACT', object)", securityPostDenormalize: self::SELF_ONLY, extraProperties: self::DENY_LOUDLY)]
#[ApiProperty(property: 'mobile', description: 'Téléphone mobile (rappels et sollicitations par SMS). Visible seulement de la personne et de l\'encadrement (organisateurs, chefs de pôle) de ses organisations ; restriction du chef de pôle à la période J-1 / fin + 2 h (RGPD) *(à implémenter)*.', example: '+33612345678', security: "object == null or is_granted('VIEW_CONTACT', object)", securityPostDenormalize: self::SELF_ONLY, extraProperties: self::DENY_LOUDLY)]
#[ApiProperty(property: 'mobileVerified', description: 'Le mobile a été vérifié par code. Lecture seule (vérification par code *à implémenter*). Front : `mobileVerifie`.', writable: false)]
#[ApiProperty(property: 'isAdult', description: 'Majeur ou non ; aucune date de naissance n\'est collectée (EF-05). Front : `majeur`.', securityPostDenormalize: self::SELF_ONLY, extraProperties: self::DENY_LOUDLY)]
#[ApiProperty(property: 'avatarUrl', description: 'URL de la photo de profil.', securityPostDenormalize: self::SELF_ONLY, extraProperties: self::DENY_LOUDLY)]
#[ApiProperty(property: 'twoFactorEnabled', description: 'Double authentification activée (obligatoire pour un organisateur, EF-04). Lecture seule : l\'activation passera par une procédure dédiée *(à implémenter)*. Front : `deuxFacteurs`.', writable: false)]
#[ApiProperty(property: 'createdAt', description: 'Date de création du compte. Front : `creeLe`.')]
#[ApiProperty(property: 'lastParticipationAt', description: 'Dernier pointage d\'arrivée. Point de départ du délai d\'anonymisation (EF-35). Lecture seule. Front : `derniereParticipation`.', writable: false)]
#[ApiProperty(property: 'deleted', description: 'Compte supprimé (anonymisé). Front : `supprime`.')]
#[ApiProperty(
    property: 'parentalConsent',
    description: 'Autorisation parentale (mineurs uniquement) ; `null` si aucune n\'a été déposée. Le mineur la dépose (`status` `declared` ou `pending`) ; seul un organisateur d\'une de ses organisations peut la valider ou la refuser (`403` sinon). Front : `autorisationParentale`.',
    securityPostDenormalize: "is_granted('VALIDATE', object) or object.getParentalConsent() == null or object.getParentalConsent().getStatus() == null or object.getParentalConsent().getStatus().value in ['declared', 'pending'] or (previous_object and previous_object.getParentalConsent() ? previous_object.getParentalConsent().getStatus() == object.getParentalConsent().getStatus() : false)",
    extraProperties: ['throw_on_access_denied' => true],
)]
#[ApiProperty(property: 'availabilityByEvent', description: 'Créneaux pour lesquels le bénévole se déclare disponible, par événement en mode `by_proposal` : `{ "<eventId>": ["<shiftId>", …] }`. Front : `disponibilites.parEvenement`.', securityPostDenormalize: self::SELF_ONLY, extraProperties: self::DENY_LOUDLY)]
#[ApiProperty(property: 'memberships', description: 'Organisations dont l\'utilisateur est membre, avec son rôle.')]
#[ApiProperty(property: 'volunteerSkills', description: 'Compétences déclarées. Front : `competences`.')]
#[ApiProperty(property: 'recurringSlots', description: 'Plages de disponibilité récurrentes. Front : `disponibilites.recurrentes`.')]
#[ApiProperty(property: 'availabilityExceptions', description: 'Jours d\'indisponibilité. Front : `disponibilites.exceptions`.')]
#[ApiProperty(property: 'devices', description: 'Appareils connectés au compte.')]
#[ApiProperty(property: 'adult', readable: false, writable: false)] // doublon de isAdult déduit du getter isAdult()
#[ApiProperty(property: 'roles', readable: false, writable: false)] // technique (sécurité Symfony)
#[ApiProperty(property: 'userIdentifier', readable: false, writable: false)] // technique (sécurité Symfony)
class User implements UserInterface
{
    /**
     * Champs d'identité : seule la personne les modifie (un organisateur qui valide une autorisation parentale
     * ne peut pas, par exemple, changer l'email et détourner ainsi le lien de connexion). Libres à la création.
     */
    private const string SELF_ONLY = "previous_object == null or is_granted('EDIT', object)";
    private const array DENY_LOUDLY = ['throw_on_access_denied' => true];

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\Column(length: 100)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 100)]
    private string $firstName;

    #[ORM\Column(length: 100)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 100)]
    private string $lastName;

    #[ORM\Column(length: 180, unique: true, nullable: true)]
    #[Assert\Email]
    #[Assert\Length(max: 180)]
    private ?string $email = null;

    #[ORM\Column(length: 20, nullable: true)]
    #[Assert\Regex(pattern: '/^\+?[0-9 .-]{6,20}$/', message: 'Numéro de mobile invalide.')]
    private ?string $mobile = null;

    #[ORM\Column]
    private bool $mobileVerified = false;

    /** Pas de date de naissance collectée (EF-05). */
    #[ORM\Column]
    private bool $isAdult = true;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $avatarUrl = null;

    /** Double authentification (obligatoire pour les organisateurs, EF-04). */
    #[ORM\Column]
    private bool $twoFactorEnabled = false;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $lastParticipationAt = null;

    #[ORM\Column]
    private bool $deleted = false;

    /** Présente uniquement si le bénévole est mineur. */
    #[ORM\Embedded(class: ParentalConsent::class)]
    private ParentalConsent $parentalConsent;

    /**
     * Disponibilité.byEvent : créneaux déclarés par événement en mode « sur proposition ».
     *
     * @var array<string, list<string>> eventId => liste d'identifiants de créneaux
     */
    #[ORM\Column(type: Types::JSON)]
    private array $availabilityByEvent = [];

    /** @var Collection<int, Membership> */
    #[ORM\OneToMany(targetEntity: Membership::class, mappedBy: 'user', orphanRemoval: true)]
    private Collection $memberships;

    /** @var Collection<int, VolunteerSkill> */
    #[ORM\OneToMany(targetEntity: VolunteerSkill::class, mappedBy: 'user', cascade: ['persist'], orphanRemoval: true)]
    private Collection $volunteerSkills;

    /** @var Collection<int, RecurringSlot> Disponibilité : plages récurrentes */
    #[ORM\OneToMany(targetEntity: RecurringSlot::class, mappedBy: 'user', cascade: ['persist'], orphanRemoval: true)]
    private Collection $recurringSlots;

    /** @var Collection<int, AvailabilityException> Disponibilité : jours d'indisponibilité */
    #[ORM\OneToMany(targetEntity: AvailabilityException::class, mappedBy: 'user', cascade: ['persist'], orphanRemoval: true)]
    private Collection $availabilityExceptions;

    /** @var Collection<int, Device> */
    #[ORM\OneToMany(targetEntity: Device::class, mappedBy: 'user', orphanRemoval: true)]
    private Collection $devices;

    public function __construct(string $firstName, string $lastName)
    {
        $this->id = Uuid::v7();
        $this->firstName = $firstName;
        $this->lastName = $lastName;
        $this->createdAt = new \DateTimeImmutable();
        $this->parentalConsent = new ParentalConsent();
        $this->memberships = new ArrayCollection();
        $this->volunteerSkills = new ArrayCollection();
        $this->recurringSlots = new ArrayCollection();
        $this->availabilityExceptions = new ArrayCollection();
        $this->devices = new ArrayCollection();
    }

    /**
     * Suppression du compte (RGPD) : anonymisation des données personnelles.
     * L'historique (affectations, messages…) est conservé mais n'est plus rattaché à une identité.
     */
    public function deleteAccount(): void
    {
        $this->firstName = 'Utilisateur';
        $this->lastName = 'supprimé';
        $this->email = null;
        $this->mobile = null;
        $this->mobileVerified = false;
        $this->avatarUrl = null;
        $this->twoFactorEnabled = false;
        $this->parentalConsent = new ParentalConsent();
        $this->availabilityByEvent = [];
        $this->volunteerSkills->clear();
        $this->recurringSlots->clear();
        $this->availabilityExceptions->clear();
        $this->devices->clear();
        $this->deleted = true;
    }

    /**
     * Export des données personnelles (droit à la portabilité, RGPD).
     *
     * @return array<string, mixed>
     */
    public function exportData(): array
    {
        return [
            'id' => (string) $this->id,
            'firstName' => $this->firstName,
            'lastName' => $this->lastName,
            'email' => $this->email,
            'mobile' => $this->mobile,
            'mobileVerified' => $this->mobileVerified,
            'isAdult' => $this->isAdult,
            'avatarUrl' => $this->avatarUrl,
            'twoFactorEnabled' => $this->twoFactorEnabled,
            'createdAt' => $this->createdAt->format(\DATE_ATOM),
            'lastParticipationAt' => $this->lastParticipationAt?->format(\DATE_ATOM),
            'parentalConsent' => $this->getParentalConsent() ? [
                'status' => $this->parentalConsent->getStatus()?->value,
                'fileName' => $this->parentalConsent->getFileName(),
                'submittedAt' => $this->parentalConsent->getSubmittedAt()?->format(\DATE_ATOM),
            ] : null,
            'memberships' => $this->memberships->map(static fn (Membership $m) => [
                'organization' => $m->getOrganization()->getName(),
                'role' => $m->getRole()->value,
                'team' => $m->getTeam()?->getName(),
            ])->getValues(),
            'skills' => $this->volunteerSkills->map(static fn (VolunteerSkill $s) => [
                'skill' => $s->getSkill()->getName(),
                'status' => $s->getStatus()->value,
                'expiresAt' => $s->getExpiresAt()?->format(\DATE_ATOM),
            ])->getValues(),
            'availability' => [
                'recurring' => $this->recurringSlots->map(static fn (RecurringSlot $r) => [
                    'weekday' => $r->getWeekday(),
                    'start' => $r->getStart(),
                    'end' => $r->getEnd(),
                ])->getValues(),
                'exceptions' => $this->availabilityExceptions->map(static fn (AvailabilityException $e) => [
                    'date' => $e->getDate()->format('Y-m-d'),
                    'note' => $e->getNote(),
                ])->getValues(),
                'byEvent' => $this->availabilityByEvent,
            ],
        ];
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    /**
     * Pas de rôle global : les droits dépendent du rôle dans chaque organisation (Membership),
     * évalués par App\Security\Voter\OrganizationVoter.
     */
    public function getRoles(): array
    {
        return ['ROLE_USER'];
    }

    public function getUserIdentifier(): string
    {
        return $this->id->toRfc4122();
    }

    /** Membership de l'utilisateur dans l'organisation donnée, ou null s'il n'en est pas membre. */
    public function getMembershipIn(Organization $organization): ?Membership
    {
        foreach ($this->memberships as $membership) {
            if ($membership->getOrganization() === $organization) {
                return $membership;
            }
        }

        return null;
    }

    public function getFirstName(): string
    {
        return $this->firstName;
    }

    public function setFirstName(string $firstName): static
    {
        $this->firstName = $firstName;

        return $this;
    }

    public function getLastName(): string
    {
        return $this->lastName;
    }

    public function setLastName(string $lastName): static
    {
        $this->lastName = $lastName;

        return $this;
    }

    public function getEmail(): ?string
    {
        return $this->email;
    }

    public function setEmail(?string $email): static
    {
        // En minuscules : l'unicité et la connexion par email ne dépendent pas de la casse.
        $this->email = null === $email ? null : mb_strtolower(trim($email));

        return $this;
    }

    public function getMobile(): ?string
    {
        return $this->mobile;
    }

    public function setMobile(?string $mobile): static
    {
        $this->mobile = null === $mobile ? null : self::normalizeMobile($mobile);

        return $this;
    }

    /** Mobile stocké sans espaces ni séparateurs, pour être retrouvé à la connexion. */
    public static function normalizeMobile(string $mobile): string
    {
        return preg_replace('/[\s.-]+/', '', $mobile);
    }

    public function isMobileVerified(): bool
    {
        return $this->mobileVerified;
    }

    public function setMobileVerified(bool $mobileVerified): static
    {
        $this->mobileVerified = $mobileVerified;

        return $this;
    }

    /**
     * Lecture du champ « isAdult » par le serializer : il cherche getIsAdult() et ne reconnaît pas isAdult()
     * pour une propriété déjà préfixée par « is ».
     */
    public function getIsAdult(): bool
    {
        return $this->isAdult;
    }

    public function isAdult(): bool
    {
        return $this->isAdult;
    }

    public function setIsAdult(bool $isAdult): static
    {
        $this->isAdult = $isAdult;

        return $this;
    }

    public function getAvatarUrl(): ?string
    {
        return $this->avatarUrl;
    }

    public function setAvatarUrl(?string $avatarUrl): static
    {
        $this->avatarUrl = $avatarUrl;

        return $this;
    }

    public function isTwoFactorEnabled(): bool
    {
        return $this->twoFactorEnabled;
    }

    public function setTwoFactorEnabled(bool $twoFactorEnabled): static
    {
        $this->twoFactorEnabled = $twoFactorEnabled;

        return $this;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getLastParticipationAt(): ?\DateTimeImmutable
    {
        return $this->lastParticipationAt;
    }

    public function setLastParticipationAt(?\DateTimeImmutable $lastParticipationAt): static
    {
        $this->lastParticipationAt = $lastParticipationAt;

        return $this;
    }

    public function isDeleted(): bool
    {
        return $this->deleted;
    }

    /** null si aucune autorisation parentale n'a été déposée. */
    public function getParentalConsent(): ?ParentalConsent
    {
        return $this->parentalConsent->isEmpty() ? null : $this->parentalConsent;
    }

    public function setParentalConsent(?ParentalConsent $parentalConsent): static
    {
        $this->parentalConsent = $parentalConsent ?? new ParentalConsent();

        return $this;
    }

    /** @return array<string, list<string>> */
    public function getAvailabilityByEvent(): array
    {
        return $this->availabilityByEvent;
    }

    /** @param array<string, list<string>> $availabilityByEvent */
    public function setAvailabilityByEvent(array $availabilityByEvent): static
    {
        $this->availabilityByEvent = $availabilityByEvent;

        return $this;
    }

    /** @return Collection<int, Membership> */
    public function getMemberships(): Collection
    {
        return $this->memberships;
    }

    /** @return Collection<int, VolunteerSkill> */
    public function getVolunteerSkills(): Collection
    {
        return $this->volunteerSkills;
    }

    public function addVolunteerSkill(Skill $skill): VolunteerSkill
    {
        $volunteerSkill = new VolunteerSkill($this, $skill);
        $this->volunteerSkills->add($volunteerSkill);

        return $volunteerSkill;
    }

    public function removeVolunteerSkill(VolunteerSkill $volunteerSkill): static
    {
        $this->volunteerSkills->removeElement($volunteerSkill);

        return $this;
    }

    /** @return Collection<int, RecurringSlot> */
    public function getRecurringSlots(): Collection
    {
        return $this->recurringSlots;
    }

    public function addRecurringSlot(int $weekday, string $start, string $end): RecurringSlot
    {
        $slot = new RecurringSlot($this, $weekday, $start, $end);
        $this->recurringSlots->add($slot);

        return $slot;
    }

    public function removeRecurringSlot(RecurringSlot $slot): static
    {
        $this->recurringSlots->removeElement($slot);

        return $this;
    }

    /** @return Collection<int, AvailabilityException> */
    public function getAvailabilityExceptions(): Collection
    {
        return $this->availabilityExceptions;
    }

    public function addAvailabilityException(\DateTimeImmutable $date, ?string $note = null): AvailabilityException
    {
        $exception = new AvailabilityException($this, $date, $note);
        $this->availabilityExceptions->add($exception);

        return $exception;
    }

    public function removeAvailabilityException(AvailabilityException $exception): static
    {
        $this->availabilityExceptions->removeElement($exception);

        return $this;
    }

    /** @return Collection<int, Device> */
    public function getDevices(): Collection
    {
        return $this->devices;
    }
}