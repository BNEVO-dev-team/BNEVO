<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use App\Repository\SatisfactionResponseRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Bridge\Doctrine\Validator\Constraints\UniqueEntity;
use Symfony\Component\Uid\Uuid;

/**
 * Réponse d'un bénévole au questionnaire de satisfaction d'un événement.
 */
#[ORM\Entity(repositoryClass: SatisfactionResponseRepository::class)]
#[ORM\UniqueConstraint(name: 'uniq_satisfaction_event_user', columns: ['event_id', 'user_id'])]
#[UniqueEntity(fields: ['event', 'user'], message: 'Ce bénévole a déjà répondu au questionnaire de cet événement.', errorPath: 'user')]
#[ApiResource(
    description: <<<'MD'
        Réponse d'un bénévole au questionnaire de satisfaction d'un événement. Front : `ReponseSatisfaction`.

        - Une seule réponse par bénévole et par événement (`422` sinon). Non modifiable.
        - La note moyenne alimente le tableau d'impact de l'organisation (EF-28).
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'event', description: 'Événement évalué. Front : `evenementId`.')]
#[ApiProperty(property: 'user', description: 'Bénévole qui répond. Front : `userId`.')]
#[ApiProperty(property: 'rating', description: 'Note de 1 à 5. Front : `note`.', example: 5)]
#[ApiProperty(property: 'wouldReturn', description: 'Reviendrait-il ? `oui`, `peut_etre` ou `non`. Front : `revenir`.', example: 'oui')]
#[ApiProperty(property: 'comment', description: 'Commentaire libre. Front : `commentaire`.')]
#[ApiProperty(property: 'date', description: 'Date de la réponse.')]
class SatisfactionResponse
{
    public const string WOULD_RETURN_YES = 'oui';
    public const string WOULD_RETURN_MAYBE = 'peut_etre';
    public const string WOULD_RETURN_NO = 'non';

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Event $event;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    /** Note de 1 à 5. */
    #[ORM\Column(type: Types::SMALLINT)]
    private int $rating;

    /** oui | peut_etre | non */
    #[ORM\Column(length: 10)]
    private string $wouldReturn;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $comment = null;

    #[ORM\Column]
    private \DateTimeImmutable $date;

    public function __construct(Event $event, User $user, int $rating, string $wouldReturn, ?string $comment = null)
    {
        if ($rating < 1 || $rating > 5) {
            throw new \InvalidArgumentException('La note doit être comprise entre 1 et 5.');
        }
        if (!\in_array($wouldReturn, [self::WOULD_RETURN_YES, self::WOULD_RETURN_MAYBE, self::WOULD_RETURN_NO], true)) {
            throw new \InvalidArgumentException(sprintf('Valeur « wouldReturn » invalide : %s.', $wouldReturn));
        }

        $this->id = Uuid::v7();
        $this->event = $event;
        $this->user = $user;
        $this->rating = $rating;
        $this->wouldReturn = $wouldReturn;
        $this->comment = $comment;
        $this->date = new \DateTimeImmutable();
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getEvent(): Event
    {
        return $this->event;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getRating(): int
    {
        return $this->rating;
    }

    public function getWouldReturn(): string
    {
        return $this->wouldReturn;
    }

    public function getComment(): ?string
    {
        return $this->comment;
    }

    public function getDate(): \DateTimeImmutable
    {
        return $this->date;
    }
}
