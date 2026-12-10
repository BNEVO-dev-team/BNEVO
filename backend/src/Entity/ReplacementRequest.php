<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use App\Enum\Channel;
use App\Enum\ReplacementStatus;
use App\Enum\SolicitationStatus;
use App\Repository\ReplacementRequestRepository;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * Demande de remplacement déclenchée par un désistement, traitée par vagues de sollicitations.
 */
#[ORM\Entity(repositoryClass: ReplacementRequestRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Demande de remplacement ouverte par un désistement, traitée par vagues de sollicitations : la **cascade** (RG-01 à RG-09). Front : `DemandeRemplacement`.

        Lecture seule : la demande est créée et avancée par le serveur *(cascade à implémenter, méthodes prêtes dans l'entité)*.

        **Déroulé**
        1. Ouverte au désistement d'un bénévole sur un créneau à venir, si personne n'est en liste d'attente.
        2. Chaque **vague** sollicite jusqu'à **5** bénévoles (réglable de 1 à 20) qui ne l'ont pas encore été (RG-04). Candidats (RG-02, RG-03) : bénévoles de l'organisation éligibles au créneau, en priorité ceux du même pôle, puis ceux qui ont le moins de créneaux sur l'événement.
        3. Une vague dure **30 min**, ou **10 min** si le créneau commence dans moins de 3 h (RG-04). Les sollicitations sans réponse expirent, la vague suivante part.
        4. Canaux (RG-06) : notification et email ; **SMS** en plus à moins de 3 h du début (décompté du quota de l'abonnement). Pas de sollicitation entre 22 h et 7 h, sauf pour un créneau qui commence avant 10 h.
        5. Le **premier qui accepte** obtient la place (RG-05) : la demande passe `filled`, une affectation `confirmed` (source `remplacement`) est créée, l'affectation désistée devient `replaced`, les autres sollicités sont prévenus (`filled_by_other`). Une acceptation qui chevauche un autre créneau du bénévole est refusée.
        6. **Escalade** (RG-07) : après 3 vagues sans succès, faute de candidat ou à H-1, la demande passe `escalated`, les sollicitations sans réponse expirent et les responsables doivent remplacer à la main.
        7. **Abandon** (RG-08) : au début du créneau, une demande encore `in_progress` passe `abandoned` ; les sollicitations sans réponse expirent.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'shift', description: 'Créneau à pourvoir. Front : `creneauId`.')]
#[ApiProperty(property: 'withdrawnAssignment', description: 'Affectation dont le désistement a ouvert la demande. Front : `affectationDesisteeId`.')]
#[ApiProperty(property: 'createdAt', description: "Date d'ouverture. Front : `creeLe`.")]
#[ApiProperty(property: 'wave', description: 'Numéro de la vague en cours ; `0` tant qu\'aucune n\'est partie. Front : `vague`.')]
#[ApiProperty(property: 'waveStartedAt', description: 'Début de la vague en cours ; sa fin = début + 30 min (ou 10 min). Front : `vagueDebut`.')]
#[ApiProperty(property: 'status', description: 'Statut : `in_progress`, `filled` (pourvue), `escalated` (à traiter à la main) ou `abandoned`. Front : `en_cours`, `pourvue`, `escaladee`, `abandonnee`.')]
#[ApiProperty(property: 'filledAt', description: 'Date à laquelle la place a été pourvue ; sert au délai médian de remplacement (EF-28). Front : `pourvueLe`.')]
#[ApiProperty(property: 'replacement', description: 'Bénévole remplaçant. Front : `remplacantId`.')]
#[ApiProperty(property: 'solicitations', description: 'Sollicitations envoyées, toutes vagues confondues.')]
#[ApiProperty(property: 'open', description: 'Vrai si la demande attend encore un remplaçant (`in_progress` ou `escalated`).')]
class ReplacementRequest
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Shift $shift;

    /** Affectation dont le désistement a déclenché la demande. */
    #[ORM\OneToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Assignment $withdrawnAssignment;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    /** Numéro de la vague en cours (0 tant qu'aucune vague n'a été lancée). */
    #[ORM\Column]
    private int $wave = 0;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $waveStartedAt = null;

    #[ORM\Column(enumType: ReplacementStatus::class)]
    private ReplacementStatus $status = ReplacementStatus::InProgress;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $filledAt = null;

    /** Bénévole remplaçant. */
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'SET NULL')]
    private ?User $replacement = null;

    /** @var Collection<int, Solicitation> */
    #[ORM\OneToMany(targetEntity: Solicitation::class, mappedBy: 'request', cascade: ['persist'], orphanRemoval: true)]
    private Collection $solicitations;

    public function __construct(Assignment $withdrawnAssignment)
    {
        $this->id = Uuid::v7();
        $this->withdrawnAssignment = $withdrawnAssignment;
        $this->shift = $withdrawnAssignment->getShift();
        $this->createdAt = new \DateTimeImmutable();
        $this->solicitations = new ArrayCollection();
    }

    /**
     * Lance une nouvelle vague : les sollicitations encore sans réponse de la vague précédente expirent,
     * puis chaque bénévole ciblé reçoit une sollicitation sur les canaux donnés.
     *
     * @param iterable<User>  $volunteers
     * @param list<Channel>   $channels
     *
     * @return list<Solicitation>
     */
    public function launchWave(iterable $volunteers, array $channels): array
    {
        $this->assertInProgress();

        foreach ($this->solicitations as $solicitation) {
            if (SolicitationStatus::Sent === $solicitation->getStatus()) {
                $solicitation->expire();
            }
        }

        ++$this->wave;
        $this->waveStartedAt = new \DateTimeImmutable();

        $created = [];
        foreach ($volunteers as $volunteer) {
            $solicitation = new Solicitation($this, $volunteer, $this->wave, $channels);
            $this->solicitations->add($solicitation);
            $created[] = $solicitation;
        }

        return $created;
    }

    /**
     * Escalade vers l'organisateur quand les vagues n'ont rien donné.
     */
    public function escalate(): void
    {
        $this->assertInProgress();

        $this->status = ReplacementStatus::Escalated;
        $this->expirePendingSolicitations();
    }

    public function abandon(): void
    {
        if (ReplacementStatus::Filled === $this->status) {
            throw new \DomainException('Une demande pourvue ne peut pas être abandonnée.');
        }

        $this->status = ReplacementStatus::Abandoned;
        $this->expirePendingSolicitations();
    }

    /**
     * Appelée quand un bénévole accepte : la demande est pourvue et les autres sollicitations sont closes.
     *
     * @throws \DomainException si la demande n'est plus ouverte ou si l'affectation désistée ne peut pas être
     *                          marquée remplacée ; dans ce cas, rien n'est modifié
     */
    public function fill(User $replacement): void
    {
        if (!$this->isOpen()) {
            throw new \DomainException(sprintf('La demande de remplacement est déjà « %s ».', $this->status->value));
        }

        // En premier : c'est la seule étape qui peut encore échouer.
        $this->withdrawnAssignment->markReplaced();

        $this->status = ReplacementStatus::Filled;
        $this->filledAt = new \DateTimeImmutable();
        $this->replacement = $replacement;

        foreach ($this->solicitations as $solicitation) {
            if (SolicitationStatus::Sent === $solicitation->getStatus()) {
                $solicitation->markFilledByOther();
            }
        }
    }

    private function expirePendingSolicitations(): void
    {
        foreach ($this->solicitations as $solicitation) {
            if (SolicitationStatus::Sent === $solicitation->getStatus()) {
                $solicitation->expire();
            }
        }
    }

    public function isOpen(): bool
    {
        return \in_array($this->status, [ReplacementStatus::InProgress, ReplacementStatus::Escalated], true);
    }

    private function assertInProgress(): void
    {
        if (ReplacementStatus::InProgress !== $this->status) {
            throw new \DomainException(sprintf('La demande de remplacement n\'est plus en cours (statut « %s »).', $this->status->value));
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

    public function getWithdrawnAssignment(): Assignment
    {
        return $this->withdrawnAssignment;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getWave(): int
    {
        return $this->wave;
    }

    public function getWaveStartedAt(): ?\DateTimeImmutable
    {
        return $this->waveStartedAt;
    }

    public function getStatus(): ReplacementStatus
    {
        return $this->status;
    }

    public function getFilledAt(): ?\DateTimeImmutable
    {
        return $this->filledAt;
    }

    public function getReplacement(): ?User
    {
        return $this->replacement;
    }

    /** @return Collection<int, Solicitation> */
    public function getSolicitations(): Collection
    {
        return $this->solicitations;
    }
}
