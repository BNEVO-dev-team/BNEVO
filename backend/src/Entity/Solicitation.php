<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use App\Enum\Channel;
use App\Enum\SolicitationStatus;
use App\Repository\SolicitationRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * Sollicitation d'un bénévole lors d'une vague de remplacement.
 */
#[ORM\Entity(repositoryClass: SolicitationRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Proposition de remplacement envoyée à un bénévole pendant une vague. Front : `Sollicitation`.

        Lecture seule. Le bénévole répond depuis le lien à usage unique reçu (notification, email ou SMS) *(opération à implémenter, `Solicitation::respond()`)*.
        - Une seule réponse possible, tant que le statut est `sent` (`409` sinon).
        - Accepter pourvoit la demande si elle est encore ouverte : premier arrivé, premier servi (RG-05).
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'request', description: 'Demande de remplacement.')]
#[ApiProperty(property: 'volunteer', description: 'Bénévole sollicité. Front : `benevoleId`.')]
#[ApiProperty(property: 'wave', description: 'Numéro de la vague. Front : `vague`.')]
#[ApiProperty(property: 'channels', description: 'Canaux utilisés : `notification`, `email`, `sms` (SMS à moins de 3 h du début, RG-06). Front : `canaux`.')]
#[ApiProperty(property: 'sentAt', description: "Date d'envoi. Front : `envoyeeLe`.")]
#[ApiProperty(property: 'status', description: 'Statut : `sent`, `accepted`, `declined`, `expired` (fin de vague sans réponse) ou `filled_by_other` (pourvue par quelqu\'un d\'autre). Front : `envoyee`, `acceptee`, `refusee`, `expiree`, `pourvu_autre`.')]
#[ApiProperty(property: 'respondedAt', description: 'Date de la réponse. Front : `reponduLe`.')]
class Solicitation
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'solicitations')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ReplacementRequest $request;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $volunteer;

    #[ORM\Column]
    private int $wave;

    /** @var list<string> valeurs de l'enum Channel */
    #[ORM\Column(type: Types::JSON)]
    private array $channels;

    #[ORM\Column]
    private \DateTimeImmutable $sentAt;

    #[ORM\Column(enumType: SolicitationStatus::class)]
    private SolicitationStatus $status = SolicitationStatus::Sent;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $respondedAt = null;

    /** @param list<Channel> $channels */
    public function __construct(ReplacementRequest $request, User $volunteer, int $wave, array $channels)
    {
        $this->id = Uuid::v7();
        $this->request = $request;
        $this->volunteer = $volunteer;
        $this->wave = $wave;
        $this->setChannels($channels);
        $this->sentAt = new \DateTimeImmutable();
    }

    /**
     * Réponse du bénévole. En cas d'acceptation, la demande de remplacement est pourvue.
     */
    public function respond(bool $accepted): void
    {
        if (SolicitationStatus::Sent !== $this->status) {
            throw new \DomainException(sprintf('Cette sollicitation n\'attend plus de réponse (statut « %s »).', $this->status->value));
        }

        if ($accepted) {
            // Avant tout changement : si la demande n'est plus ouverte, l'exception laisse la sollicitation intacte.
            $this->request->fill($this->volunteer);
        }

        $this->respondedAt = new \DateTimeImmutable();
        $this->status = $accepted ? SolicitationStatus::Accepted : SolicitationStatus::Declined;
    }

    public function expire(): void
    {
        $this->status = SolicitationStatus::Expired;
    }

    public function markFilledByOther(): void
    {
        $this->status = SolicitationStatus::FilledByOther;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getRequest(): ReplacementRequest
    {
        return $this->request;
    }

    public function getVolunteer(): User
    {
        return $this->volunteer;
    }

    public function getWave(): int
    {
        return $this->wave;
    }

    /** @return list<Channel> */
    public function getChannels(): array
    {
        return array_map(Channel::from(...), $this->channels);
    }

    /** @param list<Channel> $channels */
    public function setChannels(array $channels): static
    {
        $this->channels = array_values(array_unique(array_map(static fn (Channel $c) => $c->value, $channels)));

        return $this;
    }

    public function getSentAt(): \DateTimeImmutable
    {
        return $this->sentAt;
    }

    public function getStatus(): SolicitationStatus
    {
        return $this->status;
    }

    public function getRespondedAt(): ?\DateTimeImmutable
    {
        return $this->respondedAt;
    }
}
