<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\ActionPointRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Point d'action sur la carte d'un événement.
 */
#[ORM\Entity(repositoryClass: ActionPointRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Point de la carte d'un événement : buvette, entrée, poste de secours… Front : `PointAction`.

        Un créneau peut y être rattaché (`Shift.actionPoint`) pour que le bénévole sache où se rendre. Supprimer un point détache les créneaux qui l'utilisaient.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'event', description: 'Événement. Fixé à la création.')]
#[ApiProperty(property: 'name', description: 'Nom du point. Front : `nom`.', example: 'Buvette principale')]
#[ApiProperty(property: 'lat', description: 'Latitude (WGS 84).', example: 43.8367)]
#[ApiProperty(property: 'lng', description: 'Longitude (WGS 84).', example: 4.3601)]
class ActionPoint
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'actionPoints')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Event $event;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    private string $name;

    #[ORM\Column]
    #[Assert\Range(min: -90, max: 90)]
    private float $lat;

    #[ORM\Column]
    #[Assert\Range(min: -180, max: 180)]
    private float $lng;

    public function __construct(Event $event, string $name, float $lat, float $lng)
    {
        $this->id = Uuid::v7();
        $this->event = $event;
        $this->name = $name;
        $this->lat = $lat;
        $this->lng = $lng;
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

    public function getLat(): float
    {
        return $this->lat;
    }

    public function setLat(float $lat): static
    {
        $this->lat = $lat;

        return $this;
    }

    public function getLng(): float
    {
        return $this->lng;
    }

    public function setLng(float $lng): static
    {
        $this->lng = $lng;

        return $this;
    }
}
