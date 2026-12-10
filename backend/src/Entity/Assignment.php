<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use App\Enum\AssignmentStatus;
use App\Enum\WithdrawalReason;
use App\Repository\AssignmentRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Affectation d'un bénévole à un créneau, avec son cycle de vie :
 * proposée → confirmée → à risque → désistée → remplacée → présente → absente.
 */
#[ORM\Entity(repositoryClass: AssignmentRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Place d'un bénévole sur un créneau, avec son cycle de vie. Front : `Affectation`.

        **Création** (`source`)
        - `inscription` — inscription libre (EF-12) : `registered` ; `waitlisted` si le créneau est complet ; `pending` si le bénévole est mineur sans autorisation validée ou si le lien d'invitation exige une validation.
        - `proposition` — proposée par un responsable (mode `by_proposal`) : `proposed`, le bénévole reçoit un lien pour confirmer.
        - `manuel` — affectée directement par un responsable : `confirmed`.
        - `remplacement` — créée quand un bénévole accepte une sollicitation : `confirmed`.

        Le statut initial est aujourd'hui fourni par l'appelant ; son calcul côté serveur est *à implémenter*.

        **Transitions** (refusées sinon, `409`) — opérations dédiées *à implémenter* :

        | Action | Statuts de départ | Résultat |
        |---|---|---|
        | Confirmer | `proposed`, `registered`, `at_risk`, `pending` | `confirmed` |
        | Se désister (EF-18) | `proposed`, `registered`, `confirmed`, `at_risk`, `waitlisted`, `pending` | `withdrawn` |
        | Pointer l'arrivée (EF-21) | `confirmed`, `registered`, `at_risk`, `absent` | `present` |
        | Pointer le départ | `present` | inchangé, `departedAt` renseigné |
        | Déclarer absent (EF-22) | `confirmed`, `registered`, `at_risk` | `absent` |
        | Marquer remplacée | `withdrawn` | `replaced` |

        **Règles temporelles** *(traitement planifié à implémenter)*
        - J-2 (48 h) : rappel de confirmation aux inscrits non confirmés (EF-17).
        - H-2 : un inscrit toujours non confirmé passe `at_risk` ; une seule alerte par créneau aux responsables.
        - Un désistement à moins de 2 h du début est **tardif** (signalé aux responsables).

        **Après un désistement** sur un créneau à venir : la première personne de la liste d'attente prend la place (`registered`) et l'affectation désistée devient `replaced` ; sinon une demande de remplacement (`ReplacementRequest`) est ouverte (EF-19) *(à implémenter)*.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'shift', description: 'Créneau. Front : `creneauId`.')]
#[ApiProperty(property: 'volunteer', description: 'Bénévole affecté. Front : `benevoleId`.')]
#[ApiProperty(
    property: 'status',
    description: 'Statut : `proposed`, `registered`, `confirmed`, `at_risk`, `withdrawn`, `replaced`, `present`, `absent` (non prévenu), `waitlisted` (liste d\'attente) ou `pending` (en attente de validation). Un bénévole qui s\'inscrit lui-même ne peut choisir que `registered` ; les autres états sont fixés par l\'organisateur ou le chef du pôle (`403` sinon). Front : `proposee`, `inscrite`, `confirmee`, `a_risque`, `desistee`, `remplacee`, `presente`, `absente`, `liste_attente`, `en_attente`.',
    securityPostDenormalize: "is_granted('MANAGE', object) or object.getStatus().value == 'registered'",
    extraProperties: ['throw_on_access_denied' => true],
)]
#[ApiProperty(property: 'source', description: 'Origine : `inscription`, `proposition`, `remplacement` ou `manuel`. Fixée à la création.')]
#[ApiProperty(property: 'createdAt', description: 'Date de création ; ordre de priorité dans la liste d\'attente. Front : `creeLe`.')]
#[ApiProperty(property: 'confirmedAt', description: 'Date de confirmation. Front : `confirmeeLe`.')]
#[ApiProperty(property: 'withdrawnAt', description: 'Date du désistement. Front : `desisteeLe`.')]
#[ApiProperty(property: 'reason', description: 'Motif du désistement, facultatif : `personal`, `health`, `transport`, `work` ou `other`. Front : `motif` (`personnel`, `sante`, `transport`, `professionnel`, `autre`).')]
#[ApiProperty(property: 'reasonNote', description: 'Précision libre sur le désistement. Front : `motifNote`.')]
#[ApiProperty(property: 'arrivedAt', description: "Heure du pointage d'arrivée. Front : `arriveeLe`.")]
#[ApiProperty(property: 'departedAt', description: 'Heure du pointage de départ. Les heures réalisées se calculent entre arrivée et départ (à défaut, les horaires du créneau). Front : `departLe`.')]
#[ApiProperty(property: 'absenceJustification', description: 'Justification donnée par le bénévole après une absence non prévenue (EF-22). Front : `justificationAbsence`.')]
class Assignment
{
    public const string SOURCE_REGISTRATION = 'inscription';
    public const string SOURCE_PROPOSAL = 'proposition';
    public const string SOURCE_REPLACEMENT = 'remplacement';
    public const string SOURCE_MANUAL = 'manuel';

    public const string CHECK_IN = 'in';
    public const string CHECK_OUT = 'out';

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'assignments')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Shift $shift;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    private User $volunteer;

    #[ORM\Column(enumType: AssignmentStatus::class)]
    private AssignmentStatus $status;

    /** inscription | proposition | remplacement | manuel */
    #[ORM\Column(length: 20)]
    #[Assert\Choice(choices: [self::SOURCE_REGISTRATION, self::SOURCE_PROPOSAL, self::SOURCE_REPLACEMENT, self::SOURCE_MANUAL])]
    private string $source;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $confirmedAt = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $withdrawnAt = null;

    #[ORM\Column(nullable: true, enumType: WithdrawalReason::class)]
    private ?WithdrawalReason $reason = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $reasonNote = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $arrivedAt = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $departedAt = null;

    /** Justification d'une absence non prévenue (EF-22). */
    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $absenceJustification = null;

    public function __construct(Shift $shift, User $volunteer, string $source = self::SOURCE_REGISTRATION, AssignmentStatus $status = AssignmentStatus::Registered)
    {
        $this->id = Uuid::v7();
        $this->shift = $shift;
        $this->volunteer = $volunteer;
        $this->source = $source;
        $this->status = $status;
        $this->createdAt = new \DateTimeImmutable();
    }

    public function confirm(): void
    {
        $this->assertStatus([AssignmentStatus::Proposed, AssignmentStatus::Registered, AssignmentStatus::AtRisk, AssignmentStatus::Pending], 'confirmer');

        $this->status = AssignmentStatus::Confirmed;
        $this->confirmedAt = new \DateTimeImmutable();
    }

    public function withdraw(WithdrawalReason $reason, ?string $note = null): void
    {
        $this->assertStatus([
            AssignmentStatus::Proposed,
            AssignmentStatus::Registered,
            AssignmentStatus::Confirmed,
            AssignmentStatus::AtRisk,
            AssignmentStatus::Waitlisted,
            AssignmentStatus::Pending,
        ], 'désister');

        $this->status = AssignmentStatus::Withdrawn;
        $this->withdrawnAt = new \DateTimeImmutable();
        $this->reason = $reason;
        $this->reasonNote = $note;
    }

    /**
     * Pointage d'arrivée (« in ») ou de départ (« out »).
     */
    public function checkInOut(string $direction): void
    {
        $now = new \DateTimeImmutable();

        match ($direction) {
            self::CHECK_IN => $this->checkIn($now),
            self::CHECK_OUT => $this->checkOut($now),
            default => throw new \InvalidArgumentException(sprintf('Sens de pointage inconnu : « %s » (attendu : in ou out).', $direction)),
        };
    }

    public function markAbsent(?string $justification = null): void
    {
        $this->assertStatus([AssignmentStatus::Confirmed, AssignmentStatus::Registered, AssignmentStatus::AtRisk], 'déclarer absente');

        $this->status = AssignmentStatus::Absent;
        $this->absenceJustification = $justification;
    }

    public function markReplaced(): void
    {
        $this->assertStatus([AssignmentStatus::Withdrawn], 'marquer remplacée');

        $this->status = AssignmentStatus::Replaced;
    }

    private function checkIn(\DateTimeImmutable $now): void
    {
        $this->assertStatus([AssignmentStatus::Confirmed, AssignmentStatus::Registered, AssignmentStatus::AtRisk, AssignmentStatus::Absent], 'pointer à l\'arrivée');

        $this->status = AssignmentStatus::Present;
        $this->arrivedAt = $now;
        $this->volunteer->setLastParticipationAt($now);
    }

    private function checkOut(\DateTimeImmutable $now): void
    {
        $this->assertStatus([AssignmentStatus::Present], 'pointer au départ');

        $this->departedAt = $now;
    }

    /** @param list<AssignmentStatus> $allowed */
    private function assertStatus(array $allowed, string $action): void
    {
        if (!\in_array($this->status, $allowed, true)) {
            throw new \DomainException(sprintf('Impossible de %s une affectation au statut « %s ».', $action, $this->status->value));
        }
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getShift(): Shift
    {
        return $this->shift;
    }

    public function getVolunteer(): User
    {
        return $this->volunteer;
    }

    public function getStatus(): AssignmentStatus
    {
        return $this->status;
    }

    public function setStatus(AssignmentStatus $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function getSource(): string
    {
        return $this->source;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getConfirmedAt(): ?\DateTimeImmutable
    {
        return $this->confirmedAt;
    }

    public function getWithdrawnAt(): ?\DateTimeImmutable
    {
        return $this->withdrawnAt;
    }

    public function getReason(): ?WithdrawalReason
    {
        return $this->reason;
    }

    public function getReasonNote(): ?string
    {
        return $this->reasonNote;
    }

    public function getArrivedAt(): ?\DateTimeImmutable
    {
        return $this->arrivedAt;
    }

    public function getDepartedAt(): ?\DateTimeImmutable
    {
        return $this->departedAt;
    }

    public function getAbsenceJustification(): ?string
    {
        return $this->absenceJustification;
    }

    public function setAbsenceJustification(?string $absenceJustification): static
    {
        $this->absenceJustification = $absenceJustification;

        return $this;
    }
}
