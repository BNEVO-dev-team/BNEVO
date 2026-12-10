<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\RecurringSlotRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Plage de disponibilité récurrente d'un bénévole (Availability).
 */
#[ORM\Entity(repositoryClass: RecurringSlotRepository::class)]
#[ApiResource(
    description: <<<'MD'
        Plage de disponibilité qui se répète chaque semaine, ex. « le samedi de 09:00 à 18:00 » (EF-07). Front : `PlageRecurrente`.

        - Un bénévole est disponible pour un créneau si une de ses plages couvre tout le créneau, le même jour de la semaine.
        - Sans aucune plage déclarée, le bénévole est considéré disponible.
        - Sert aux suggestions et à la cascade de remplacement, pas à bloquer l'inscription du bénévole lui-même.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')"), new Post(securityPostDenormalize: "is_granted('CREATE', object)"), new Patch(security: "is_granted('EDIT', object)", securityPostDenormalize: "is_granted('EDIT', object)"), new Delete(security: "is_granted('DELETE', object)")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'user', description: 'Bénévole. Fixé à la création.')]
#[ApiProperty(property: 'weekday', description: 'Jour de la semaine : `0` = dimanche … `6` = samedi. Front : `jour`.', example: 6)]
#[ApiProperty(property: 'start', description: 'Heure de début, `HH:MM`. Front : `debut`.', example: '09:00')]
#[ApiProperty(property: 'end', description: 'Heure de fin, `HH:MM`, après le début. Front : `fin`.', example: '18:00')]
class RecurringSlot
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne(inversedBy: 'recurringSlots')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private User $user;

    /** 0 = dimanche … 6 = samedi */
    #[ORM\Column(type: 'smallint')]
    #[Assert\Range(min: 0, max: 6)]
    private int $weekday;

    /** « HH:MM » */
    #[ORM\Column(name: 'start_time', length: 5)]
    #[Assert\Regex(pattern: '/^([01]\d|2[0-3]):[0-5]\d$/', message: 'Heure attendue au format HH:MM.')]
    private string $start;

    /** « HH:MM » */
    #[ORM\Column(name: 'end_time', length: 5)]
    #[Assert\Regex(pattern: '/^([01]\d|2[0-3]):[0-5]\d$/', message: 'Heure attendue au format HH:MM.')]
    #[Assert\GreaterThan(propertyPath: 'start', message: 'La fin de la plage doit être après son début.')]
    private string $end;

    public function __construct(User $user, int $weekday, string $start, string $end)
    {
        $this->id = Uuid::v7();
        $this->user = $user;
        $this->setWeekday($weekday);
        $this->start = $start;
        $this->end = $end;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getWeekday(): int
    {
        return $this->weekday;
    }

    public function setWeekday(int $weekday): static
    {
        if ($weekday < 0 || $weekday > 6) {
            throw new \InvalidArgumentException('Le jour doit être compris entre 0 (dimanche) et 6 (samedi).');
        }
        $this->weekday = $weekday;

        return $this;
    }

    public function getStart(): string
    {
        return $this->start;
    }

    public function setStart(string $start): static
    {
        $this->start = $start;

        return $this;
    }

    public function getEnd(): string
    {
        return $this->end;
    }

    public function setEnd(string $end): static
    {
        $this->end = $end;

        return $this;
    }
}
