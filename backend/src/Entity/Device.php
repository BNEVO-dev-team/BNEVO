<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use App\Repository\DeviceRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * Appareil connecté au compte d'un utilisateur.
 */
#[ORM\Entity(repositoryClass: DeviceRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Appareil (navigateur, téléphone) connecté au compte. Front : `Appareil`.

        Créé à la connexion. L'utilisateur voit la liste de ses appareils et peut en retirer un (`DELETE`). Fermer les sessions de cet appareil en même temps est *à implémenter* : aujourd'hui elles restent ouvertes, sans appareil.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'user', description: 'Propriétaire du compte.')]
#[ApiProperty(property: 'label', description: "Libellé de l'appareil. Front : `libelle`.", example: 'Chrome · Android')]
#[ApiProperty(property: 'lastActiveAt', description: 'Dernière activité. Front : `derniereActivite`.')]
#[ApiProperty(property: 'isCurrent', description: "Vrai pour l'appareil de la requête en cours (non stocké). Front : `courant`.")]
#[ApiProperty(property: 'current', readable: false, writable: false)] // doublon de isCurrent déduit du getter isCurrent()
class Device
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'devices')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(length: 255)]
    private string $label;

    #[ORM\Column]
    private \DateTimeImmutable $lastActiveAt;

    /** Appareil de la requête courante (pas persisté : dépend de la session). */
    private bool $isCurrent = false;

    public function __construct(User $user, string $label)
    {
        $this->id = Uuid::v7();
        $this->user = $user;
        $this->label = $label;
        $this->lastActiveAt = new \DateTimeImmutable();
    }

    public function touch(): static
    {
        $this->lastActiveAt = new \DateTimeImmutable();

        return $this;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getLabel(): string
    {
        return $this->label;
    }

    public function setLabel(string $label): static
    {
        $this->label = $label;

        return $this;
    }

    public function getLastActiveAt(): \DateTimeImmutable
    {
        return $this->lastActiveAt;
    }

    public function isCurrent(): bool
    {
        return $this->isCurrent;
    }

    /** Lecture du champ « isCurrent » par le serializer (voir User::getIsAdult()). */
    public function getIsCurrent(): bool
    {
        return $this->isCurrent;
    }

    public function setIsCurrent(bool $isCurrent): static
    {
        $this->isCurrent = $isCurrent;

        return $this;
    }
}
