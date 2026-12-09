<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\AttachmentRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Document joint à un événement.
 */
#[ORM\Entity(repositoryClass: AttachmentRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Document joint à un événement : plan d'accès, consignes de sécurité… Front : `DocumentJoint`.

        Visible des bénévoles inscrits. Non copié lors de la duplication d'un événement. L'envoi du fichier lui-même n'est pas géré ici : `url` pointe vers le fichier stocké.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'event', description: 'Événement. Fixé à la création.')]
#[ApiProperty(property: 'name', description: 'Nom du fichier. Front : `nom`.', example: 'plan-acces.pdf')]
#[ApiProperty(property: 'size', description: 'Taille en octets. Front : `taille`.', example: 245760)]
#[ApiProperty(property: 'url', description: 'URL de téléchargement.')]
class Attachment
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'attachments')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Event $event;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $name;

    /** Taille en octets. */
    #[ORM\Column]
    #[Assert\PositiveOrZero]
    private int $size;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $url = null;

    public function __construct(Event $event, string $name, int $size, ?string $url = null)
    {
        $this->id = Uuid::v7();
        $this->event = $event;
        $this->name = $name;
        $this->size = $size;
        $this->url = $url;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getEvent(): Event
    {
        return $this->event;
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

    public function getSize(): int
    {
        return $this->size;
    }

    public function setSize(int $size): static
    {
        $this->size = $size;

        return $this;
    }

    public function getUrl(): ?string
    {
        return $this->url;
    }

    public function setUrl(?string $url): static
    {
        $this->url = $url;

        return $this;
    }
}
