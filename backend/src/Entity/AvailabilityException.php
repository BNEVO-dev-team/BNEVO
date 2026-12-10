<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\AvailabilityExceptionRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * Jour où le bénévole n'est PAS disponible malgré ses plages récurrentes (Availability).
 */
#[ORM\Entity(repositoryClass: AvailabilityExceptionRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Jour où le bénévole n'est **pas** disponible, malgré ses plages récurrentes (EF-07). Front : `ExceptionDispo`.

        Un créneau qui commence ce jour-là le rend indisponible, quelles que soient ses plages.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'user', description: 'Bénévole. Fixé à la création.')]
#[ApiProperty(property: 'date', description: "Jour d'indisponibilité (seule la date compte).", example: '2026-12-24')]
#[ApiProperty(property: 'note', description: 'Remarque libre, ex. « en vacances ».')]
class AvailabilityException
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'availabilityExceptions')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column(type: Types::DATE_IMMUTABLE)]
    private \DateTimeImmutable $date;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $note = null;

    public function __construct(User $user, \DateTimeImmutable $date, ?string $note = null)
    {
        $this->id = Uuid::v7();
        $this->user = $user;
        $this->date = $date;
        $this->note = $note;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getDate(): \DateTimeImmutable
    {
        return $this->date;
    }

    public function setDate(\DateTimeImmutable $date): static
    {
        $this->date = $date;

        return $this;
    }

    public function getNote(): ?string
    {
        return $this->note;
    }

    public function setNote(?string $note): static
    {
        $this->note = $note;

        return $this;
    }
}
