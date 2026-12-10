<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\ShiftRepository;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Créneau d'un événement : un poste, un horaire, un pôle.
 */
#[ORM\Entity(repositoryClass: ShiftRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Créneau d'un événement : un poste, un horaire, un pôle, un effectif. Front : `Creneau`.

        Plusieurs postes au même horaire = plusieurs créneaux.

        **Effectif**
        - Une affectation occupe une place si son statut est `proposed`, `registered`, `confirmed`, `at_risk`, `present` ou `pending`. La liste d'attente (`waitlisted`) n'en occupe pas.
        - Complet quand les places occupées atteignent `maxStaff` : une nouvelle inscription part en liste d'attente.
        - Sous-effectif quand les places occupées sont sous `minStaff` dans les 7 jours avant le début ; alertes à J-7, J-2 et H-4 (EF-16) *(à implémenter)*.

        **Éligibilité d'un bénévole** (EF-13) — motifs bloquants :
        - le créneau a commencé ; il y est déjà inscrit ou s'en est désisté ;
        - le créneau est complet (sauf liste d'attente) ;
        - `adultsOnly` et le bénévole est mineur ;
        - une compétence de `requiredSkills` n'est pas validée ou a expiré ;
        - il est déjà sur un autre créneau aux mêmes heures (chevauchement) ;
        - hors de ses disponibilités (bloquant pour les suggestions et le remplacement, pas pour l'inscription libre).

        Ces contrôles ne sont pas encore appliqués par l'API *(à implémenter)*.

        **Pointage** (EF-21) : le jour J, un QR code propre au créneau sert au pointage d'arrivée et de départ (`Shift::generateQrCode()`).
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'event', description: 'Événement. Fixé à la création. Front : `evenementId`.')]
#[ApiProperty(property: 'team', description: 'Pôle responsable du créneau. Front : `poleId`.')]
#[ApiProperty(property: 'position', description: 'Intitulé du poste. Front : `poste`.', example: 'Service et caisse')]
#[ApiProperty(property: 'description', description: 'Consignes du poste.')]
#[ApiProperty(property: 'start', description: 'Début. Front : `debut`.')]
#[ApiProperty(property: 'end', description: 'Fin, après le début. Front : `fin`.')]
#[ApiProperty(property: 'minStaff', description: 'Effectif minimum ; en dessous, le créneau est en sous-effectif. Front : `effectifMin`.', example: 2)]
#[ApiProperty(property: 'maxStaff', description: 'Effectif maximum (≥ `minStaff`) ; au-delà, liste d\'attente. Front : `effectifMax`.', example: 4)]
#[ApiProperty(property: 'requiredSkills', description: 'Compétences exigées, validées et non expirées. Front : `competencesRequises`.')]
#[ApiProperty(property: 'adultsOnly', description: 'Réservé aux majeurs. Front : `reserveMajeurs`.')]
#[ApiProperty(property: 'actionPoint', description: 'Point de la carte où se tient le poste ; doit appartenir au même événement. Front : `pointId`.')]
#[ApiProperty(property: 'assignments', description: 'Affectations des bénévoles sur ce créneau.')]
class Shift
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'shifts')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Event $event;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    private Team $team;

    /** Intitulé du poste, ex. « Service et caisse ». */
    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $position;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $description = null;

    #[ORM\Column(name: 'starts_at')]
    private \DateTimeImmutable $start;

    #[ORM\Column(name: 'ends_at')]
    #[Assert\GreaterThan(propertyPath: 'start', message: 'La fin du créneau doit être postérieure à son début.')]
    private \DateTimeImmutable $end;

    #[ORM\Column]
    #[Assert\Positive]
    private int $minStaff = 1;

    #[ORM\Column]
    #[Assert\Positive]
    #[Assert\GreaterThanOrEqual(propertyPath: 'minStaff', message: "L'effectif maximum doit être au moins égal à l'effectif minimum.")]
    private int $maxStaff = 1;

    /** @var Collection<int, Skill> */
    #[ORM\ManyToMany(targetEntity: Skill::class)]
    #[ORM\JoinTable(name: 'shift_required_skill')]
    private Collection $requiredSkills;

    #[ORM\Column]
    private bool $adultsOnly = false;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'SET NULL')]
    private ?ActionPoint $actionPoint = null;

    /** @var Collection<int, Assignment> */
    #[ORM\OneToMany(targetEntity: Assignment::class, mappedBy: 'shift')]
    private Collection $assignments;

    public function __construct(Event $event, Team $team, string $position, \DateTimeImmutable $start, \DateTimeImmutable $end)
    {
        if ($end <= $start) {
            throw new \InvalidArgumentException('La fin du créneau doit être postérieure à son début.');
        }

        $this->id = Uuid::v7();
        $this->event = $event;
        $this->team = $team;
        $this->position = $position;
        $this->start = $start;
        $this->end = $end;
        $this->requiredSkills = new ArrayCollection();
        $this->assignments = new ArrayCollection();
    }

    /**
     * Contenu à encoder dans le QR code de pointage du créneau.
     * Le rendu en image est à faire côté front ou via une librairie dédiée.
     */
    public function generateQrCode(): string
    {
        return sprintf('bnevo:shift:%s', $this->id->toRfc4122());
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getEvent(): Event
    {
        return $this->event;
    }

    public function getTeam(): Team
    {
        return $this->team;
    }

    public function setTeam(Team $team): static
    {
        $this->team = $team;

        return $this;
    }

    public function getPosition(): string
    {
        return $this->position;
    }

    public function setPosition(string $position): static
    {
        $this->position = $position;

        return $this;
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(?string $description): static
    {
        $this->description = $description;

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

    public function getMinStaff(): int
    {
        return $this->minStaff;
    }

    public function setMinStaff(int $minStaff): static
    {
        $this->minStaff = $minStaff;

        return $this;
    }

    public function getMaxStaff(): int
    {
        return $this->maxStaff;
    }

    public function setMaxStaff(int $maxStaff): static
    {
        $this->maxStaff = $maxStaff;

        return $this;
    }

    /** @return Collection<int, Skill> */
    public function getRequiredSkills(): Collection
    {
        return $this->requiredSkills;
    }

    public function addRequiredSkill(Skill $skill): static
    {
        if (!$this->requiredSkills->contains($skill)) {
            $this->requiredSkills->add($skill);
        }

        return $this;
    }

    public function removeRequiredSkill(Skill $skill): static
    {
        $this->requiredSkills->removeElement($skill);

        return $this;
    }

    public function isAdultsOnly(): bool
    {
        return $this->adultsOnly;
    }

    public function setAdultsOnly(bool $adultsOnly): static
    {
        $this->adultsOnly = $adultsOnly;

        return $this;
    }

    public function getActionPoint(): ?ActionPoint
    {
        return $this->actionPoint;
    }

    public function setActionPoint(?ActionPoint $actionPoint): static
    {
        $this->actionPoint = $actionPoint;

        return $this;
    }

    /** @return Collection<int, Assignment> */
    public function getAssignments(): Collection
    {
        return $this->assignments;
    }
}
