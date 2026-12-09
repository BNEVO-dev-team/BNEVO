<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\MessageRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Message du chat d'un événement (canal général, ou canal d'un pôle si team est renseigné).
 */
#[ORM\Entity(repositoryClass: MessageRepository::class)]
#[ORM\Index(name: 'idx_message_event_sent', columns: ['event_id', 'sent_at'])]
#[ApiResource(
    description: <<<'MD'
        Message du chat d'un événement. Front : `Message`.

        - Sans `team` : canal général de l'événement. Avec `team` : canal du pôle.
        - Diffusé en temps réel par Mercure *(à implémenter)*.
        - Modération : un responsable peut masquer un message (`hidden`). Il reste en base mais n'est plus affiché.
        - Le texte n'est pas modifiable après envoi.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'event', description: 'Événement. Front : `evenementId`.')]
#[ApiProperty(property: 'team', description: 'Canal du pôle ; `null` = canal général. Front : `poleId`.')]
#[ApiProperty(property: 'author', description: 'Auteur : obligatoirement l\'utilisateur connecté (`403` sinon). Fixé à la création. Front : `auteurId`.')]
#[ApiProperty(property: 'text', description: 'Contenu du message. Front : `texte`.')]
#[ApiProperty(property: 'photoUrl', description: 'URL d\'une photo jointe.')]
#[ApiProperty(property: 'sentAt', description: "Date d'envoi. Front : `date`.")]
#[ApiProperty(
    property: 'hidden',
    description: 'Masqué par la modération : seuls un organisateur ou le chef du pôle concerné peuvent le changer (`403` sinon). Un message masqué reste visible de son auteur et des modérateurs. Front : `masque`.',
    securityPostDenormalize: "is_granted('MODERATE', object) or object.isHidden() == (previous_object ? previous_object.isHidden() : false)",
    extraProperties: ['throw_on_access_denied' => true],
)]
class Message
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Event $event;

    /** Canal du pôle ; null = canal général de l'événement. */
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'CASCADE')]
    private ?Team $team = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    private User $author;

    #[ORM\Column(type: Types::TEXT)]
    #[Assert\NotBlank]
    private string $text;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $photoUrl = null;

    #[ORM\Column]
    private \DateTimeImmutable $sentAt;

    /** Message masqué par la modération. */
    #[ORM\Column]
    private bool $hidden = false;

    public function __construct(Event $event, User $author, string $text, ?Team $team = null)
    {
        $this->id = Uuid::v7();
        $this->event = $event;
        $this->author = $author;
        $this->text = $text;
        $this->team = $team;
        $this->sentAt = new \DateTimeImmutable();
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getEvent(): Event
    {
        return $this->event;
    }

    public function getTeam(): ?Team
    {
        return $this->team;
    }

    public function getAuthor(): User
    {
        return $this->author;
    }

    public function getText(): string
    {
        return $this->text;
    }

    public function getPhotoUrl(): ?string
    {
        return $this->photoUrl;
    }

    public function setPhotoUrl(?string $photoUrl): static
    {
        $this->photoUrl = $photoUrl;

        return $this;
    }

    public function getSentAt(): \DateTimeImmutable
    {
        return $this->sentAt;
    }

    public function isHidden(): bool
    {
        return $this->hidden;
    }

    public function setHidden(bool $hidden): static
    {
        $this->hidden = $hidden;

        return $this;
    }
}
