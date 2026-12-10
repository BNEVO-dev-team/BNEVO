<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use App\Enum\NotificationType;
use App\Repository\NotificationRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

#[ORM\Entity(repositoryClass: NotificationRepository::class)]
#[ORM\Index(name: 'idx_notification_user_read', columns: ['user_id', 'is_read'])]
#[ApiResource(
    description: <<<'MD'
        Notification affichée dans l'application d'un utilisateur. Front : `Notification`.

        Lecture seule : créée par le serveur (proposition de créneau, rappel de confirmation, désistement, sollicitation de remplacement, validation…). Le passage à « lue » se fera par une opération dédiée *(à implémenter, `Notification::markAsRead()`)*.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'user', description: 'Destinataire. Front : `userId`.')]
#[ApiProperty(property: 'title', description: 'Titre. Front : `titre`.', example: 'Confirmez votre présence')]
#[ApiProperty(property: 'message', description: 'Texte.')]
#[ApiProperty(property: 'date', description: "Date d'émission.")]
#[ApiProperty(property: 'read', description: 'Lue. Front : `lu`.')]
#[ApiProperty(property: 'type', description: 'Type : `info`, `success`, `alert` ou `action` (une réponse est attendue). Front : `info`, `succes`, `alerte`, `action`.')]
#[ApiProperty(property: 'link', description: "Lien interne vers l'écran concerné ou vers une page d'action à usage unique. Front : `lien`.")]
class Notification
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(length: 255)]
    private string $title;

    #[ORM\Column(type: Types::TEXT)]
    private string $message;

    #[ORM\Column]
    private \DateTimeImmutable $date;

    #[ORM\Column(name: 'is_read')]
    private bool $read = false;

    #[ORM\Column(enumType: NotificationType::class)]
    private NotificationType $type;

    /** Lien interne vers l'écran concerné. */
    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $link = null;

    public function __construct(User $user, string $title, string $message, NotificationType $type = NotificationType::Info, ?string $link = null)
    {
        $this->id = Uuid::v7();
        $this->user = $user;
        $this->title = $title;
        $this->message = $message;
        $this->type = $type;
        $this->link = $link;
        $this->date = new \DateTimeImmutable();
    }

    public function markAsRead(): void
    {
        $this->read = true;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getTitle(): string
    {
        return $this->title;
    }

    public function getMessage(): string
    {
        return $this->message;
    }

    public function getDate(): \DateTimeImmutable
    {
        return $this->date;
    }

    public function isRead(): bool
    {
        return $this->read;
    }

    public function getType(): NotificationType
    {
        return $this->type;
    }

    public function getLink(): ?string
    {
        return $this->link;
    }
}
