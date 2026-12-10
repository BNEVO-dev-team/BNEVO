<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Enum\EventStatus;
use App\Enum\RegistrationMode;
use App\Repository\EventRepository;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity(repositoryClass: EventRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Événement d'une organisation : fête, festival, collecte… découpé en créneaux (`Shift`). Front : `Evenement`.

        **Statuts** (`status`, lecture seule ici) :

        | Depuis | Vers |
        |---|---|
        | `draft` (brouillon) | `published`, `cancelled` |
        | `published` (publié) | `draft`, `ongoing`, `cancelled` |
        | `ongoing` (en cours) | `closed`, `cancelled` |
        | `closed` (clos), `cancelled` (annulé) | — |

        - Toute autre transition est refusée (`409`). Le changement de statut passera par une opération dédiée *(à implémenter, `Event::changeStatus()`)*.
        - Un traitement planifié passe `published` → `ongoing` au début et → `closed` à la fin *(à implémenter)*.
        - Seuls les événements publiés sont visibles des bénévoles ; un brouillon ou un événement annulé ne génère pas d'alerte.
        - Créé à l'état `draft`. La fin doit être postérieure au début (`422`).
        - **Mode d'inscription** : `open` (le bénévole s'inscrit lui-même, EF-12) ou `by_proposal` (le bénévole déclare ses disponibilités et l'organisation lui propose des créneaux).
        - **Duplication** (EF-11) : copie en brouillon décalée de N jours, avec créneaux et points d'action, sans affectations ni documents *(opération à implémenter, `Event::duplicate()`)*.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'organization', description: 'Organisation qui organise. Fixée à la création. Front : `orgId`.')]
#[ApiProperty(property: 'title', description: 'Titre. Front : `titre`.', example: 'Fête de quartier 2026')]
#[ApiProperty(property: 'description', description: 'Description affichée aux bénévoles.')]
#[ApiProperty(property: 'location', description: 'Lieu (adresse en texte libre). Front : `lieu`.', example: 'Place de la Mairie, Nîmes')]
#[ApiProperty(property: 'start', description: 'Début. Front : `debut`.')]
#[ApiProperty(property: 'end', description: 'Fin, après le début. Front : `fin`.')]
#[ApiProperty(property: 'status', description: 'Statut : `draft`, `published`, `ongoing`, `closed` ou `cancelled`. Front : `brouillon`, `publie`, `en_cours`, `clos`, `annule`. Lecture seule.')]
#[ApiProperty(property: 'registrationMode', description: "Mode d'inscription : `open` (libre) ou `by_proposal` (sur proposition). Front : `modeInscription` (`libre` / `proposition`).")]
#[ApiProperty(property: 'perks', description: 'Avantages offerts aux bénévoles (repas, t-shirt…). Front : `avantages`.', example: ['Repas offert', 'T-shirt'])]
#[ApiProperty(property: 'coverImageUrl', description: 'URL du visuel. Front : `visuelUrl`.')]
#[ApiProperty(property: 'createdAt', description: 'Date de création. Front : `creeLe`.')]
#[ApiProperty(property: 'shifts', description: 'Créneaux, triés par heure de début. Front : `Creneau[]`.')]
#[ApiProperty(property: 'attachments', description: 'Documents joints. Front : `documents`.')]
#[ApiProperty(property: 'actionPoints', description: 'Points de la carte. Front : `points`.')]
class Event
{
    /** Transitions de statut autorisées. */
    private const array TRANSITIONS = [
        EventStatus::Draft->value => [EventStatus::Published, EventStatus::Cancelled],
        EventStatus::Published->value => [EventStatus::Draft, EventStatus::Ongoing, EventStatus::Cancelled],
        EventStatus::Ongoing->value => [EventStatus::Closed, EventStatus::Cancelled],
        EventStatus::Closed->value => [],
        EventStatus::Cancelled->value => [],
    ];

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'events')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Organization $organization;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $title;

    #[ORM\Column(type: Types::TEXT)]
    private string $description = '';

    #[ORM\Column(length: 255)]
    private string $location = '';

    #[ORM\Column(name: 'starts_at')]
    private \DateTimeImmutable $start;

    #[ORM\Column(name: 'ends_at')]
    #[Assert\GreaterThan(propertyPath: 'start', message: "La fin de l'événement doit être postérieure à son début.")]
    private \DateTimeImmutable $end;

    #[ORM\Column(enumType: EventStatus::class)]
    private EventStatus $status = EventStatus::Draft;

    #[ORM\Column(enumType: RegistrationMode::class)]
    private RegistrationMode $registrationMode = RegistrationMode::Open;

    /** @var list<string> */
    #[ORM\Column(type: Types::JSON)]
    private array $perks = [];

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $coverImageUrl = null;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    /** @var Collection<int, Shift> */
    #[ORM\OneToMany(targetEntity: Shift::class, mappedBy: 'event', cascade: ['persist'], orphanRemoval: true)]
    #[ORM\OrderBy(['start' => 'ASC'])]
    private Collection $shifts;

    /** @var Collection<int, Attachment> */
    #[ORM\OneToMany(targetEntity: Attachment::class, mappedBy: 'event', cascade: ['persist'], orphanRemoval: true)]
    private Collection $attachments;

    /** @var Collection<int, ActionPoint> */
    #[ORM\OneToMany(targetEntity: ActionPoint::class, mappedBy: 'event', cascade: ['persist'], orphanRemoval: true)]
    private Collection $actionPoints;

    public function __construct(Organization $organization, string $title, \DateTimeImmutable $start, \DateTimeImmutable $end)
    {
        if ($end <= $start) {
            throw new \InvalidArgumentException('La fin de l\'événement doit être postérieure à son début.');
        }

        $this->id = Uuid::v7();
        $this->organization = $organization;
        $this->title = $title;
        $this->start = $start;
        $this->end = $end;
        $this->createdAt = new \DateTimeImmutable();
        $this->shifts = new ArrayCollection();
        $this->attachments = new ArrayCollection();
        $this->actionPoints = new ArrayCollection();
    }

    /**
     * Duplique l'événement (brouillon) décalé de $days jours, avec ses points d'action et ses créneaux.
     * Les affectations et les pièces jointes ne sont pas copiées.
     */
    public function duplicate(int $days): self
    {
        $offset = sprintf('%+d days', $days);

        $copy = new self($this->organization, $this->title, $this->start->modify($offset), $this->end->modify($offset));
        $copy->description = $this->description;
        $copy->location = $this->location;
        $copy->registrationMode = $this->registrationMode;
        $copy->perks = $this->perks;
        $copy->coverImageUrl = $this->coverImageUrl;

        $pointsMap = new \SplObjectStorage();
        foreach ($this->actionPoints as $point) {
            $pointsMap[$point] = $copy->addActionPoint($point->getName(), $point->getLat(), $point->getLng());
        }

        foreach ($this->shifts as $shift) {
            $newShift = $copy->addShift($shift->getTeam(), $shift->getPosition(), $shift->getStart()->modify($offset), $shift->getEnd()->modify($offset))
                ->setDescription($shift->getDescription())
                ->setMinStaff($shift->getMinStaff())
                ->setMaxStaff($shift->getMaxStaff())
                ->setAdultsOnly($shift->isAdultsOnly())
                ->setActionPoint($shift->getActionPoint() ? $pointsMap[$shift->getActionPoint()] : null);

            foreach ($shift->getRequiredSkills() as $skill) {
                $newShift->addRequiredSkill($skill);
            }
        }

        return $copy;
    }

    /**
     * @throws \DomainException si la transition n'est pas autorisée
     */
    public function changeStatus(EventStatus $status): void
    {
        if ($status === $this->status) {
            return;
        }

        if (!\in_array($status, self::TRANSITIONS[$this->status->value], true)) {
            throw new \DomainException(sprintf('Transition de statut interdite : %s → %s.', $this->status->value, $status->value));
        }

        $this->status = $status;
    }

    public function addShift(Team $team, string $position, \DateTimeImmutable $start, \DateTimeImmutable $end): Shift
    {
        $shift = new Shift($this, $team, $position, $start, $end);
        $this->shifts->add($shift);

        return $shift;
    }

    public function removeShift(Shift $shift): static
    {
        $this->shifts->removeElement($shift);

        return $this;
    }

    public function addAttachment(string $name, int $size, ?string $url = null): Attachment
    {
        $attachment = new Attachment($this, $name, $size, $url);
        $this->attachments->add($attachment);

        return $attachment;
    }

    public function removeAttachment(Attachment $attachment): static
    {
        $this->attachments->removeElement($attachment);

        return $this;
    }

    public function addActionPoint(string $name, float $lat, float $lng): ActionPoint
    {
        $point = new ActionPoint($this, $name, $lat, $lng);
        $this->actionPoints->add($point);

        return $point;
    }

    public function removeActionPoint(ActionPoint $point): static
    {
        foreach ($this->shifts as $shift) {
            if ($shift->getActionPoint() === $point) {
                $shift->setActionPoint(null);
            }
        }
        $this->actionPoints->removeElement($point);

        return $this;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getOrganization(): Organization
    {
        return $this->organization;
    }

    public function getTitle(): string
    {
        return $this->title;
    }

    public function setTitle(string $title): static
    {
        $this->title = $title;

        return $this;
    }

    public function getDescription(): string
    {
        return $this->description;
    }

    public function setDescription(string $description): static
    {
        $this->description = $description;

        return $this;
    }

    public function getLocation(): string
    {
        return $this->location;
    }

    public function setLocation(string $location): static
    {
        $this->location = $location;

        return $this;
    }

    public function getStart(): \DateTimeImmutable
    {
        return $this->start;
    }

    public function setStart(\DateTimeImmutable $start): static
    {
        $this->start = $start;

        return $this;
    }

    public function getEnd(): \DateTimeImmutable
    {
        return $this->end;
    }

    public function setEnd(\DateTimeImmutable $end): static
    {
        $this->end = $end;

        return $this;
    }

    public function getStatus(): EventStatus
    {
        return $this->status;
    }

    public function getRegistrationMode(): RegistrationMode
    {
        return $this->registrationMode;
    }

    public function setRegistrationMode(RegistrationMode $registrationMode): static
    {
        $this->registrationMode = $registrationMode;

        return $this;
    }

    /** @return list<string> */
    public function getPerks(): array
    {
        return $this->perks;
    }

    /** @param list<string> $perks */
    public function setPerks(array $perks): static
    {
        $this->perks = array_values($perks);

        return $this;
    }

    public function getCoverImageUrl(): ?string
    {
        return $this->coverImageUrl;
    }

    public function setCoverImageUrl(?string $coverImageUrl): static
    {
        $this->coverImageUrl = $coverImageUrl;

        return $this;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    /** @return Collection<int, Shift> */
    public function getShifts(): Collection
    {
        return $this->shifts;
    }

    /** @return Collection<int, Attachment> */
    public function getAttachments(): Collection
    {
        return $this->attachments;
    }

    /** @return Collection<int, ActionPoint> */
    public function getActionPoints(): Collection
    {
        return $this->actionPoints;
    }
}
