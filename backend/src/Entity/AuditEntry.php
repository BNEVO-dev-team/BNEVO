<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use App\Repository\AuditEntryRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * Entrée du journal d'audit d'une organisation (immuable).
 */
#[ORM\Entity(repositoryClass: AuditEntryRepository::class)]
#[ORM\Index(name: 'idx_audit_org_date', columns: ['organization_id', 'date'])]
#[ApiResource(
    description: <<<'MD'
        Journal d'audit d'une organisation : qui a fait quoi, quand, avec l'état avant et après. Front : `AuditEntry`.

        Lecture seule et immuable. Alimenté par le serveur à chaque action notable (inscription, confirmation, désistement, pointage, vague de remplacement…) *(à implémenter)*. Une entrée sans auteur est une action du système.
        MD,
    operations: [new Get(security: "is_granted('VIEW', object)"), new GetCollection(security: "is_granted('ROLE_USER')")],
)]
#[ApiProperty(property: 'id', description: 'Identifiant (UUID v7).')]
#[ApiProperty(property: 'organization', description: 'Organisation. Front : `orgId`.')]
#[ApiProperty(property: 'date', description: "Date de l'action.")]
#[ApiProperty(property: 'author', description: "Auteur ; `null` pour une action du système. Front : `auteurId` (`systeme`).")]
#[ApiProperty(property: 'action', description: 'Action, ex. « Désistement ».')]
#[ApiProperty(property: 'target', description: 'Élément concerné, en texte. Front : `cible`.')]
#[ApiProperty(property: 'before', description: 'Valeur avant. Front : `avant`.')]
#[ApiProperty(property: 'after', description: 'Valeur après. Front : `apres`.')]
#[ApiProperty(property: 'system', description: 'Vrai si l\'action a été faite par le système.')]
class AuditEntry
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME, unique: true)]
    private Uuid $id;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Organization $organization;

    #[ORM\Column]
    private \DateTimeImmutable $date;

    /** Auteur de l'action ; null = action du système. */
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(onDelete: 'SET NULL')]
    private ?User $author;

    #[ORM\Column(length: 100)]
    private string $action;

    #[ORM\Column(length: 255)]
    private string $target;

    // « before » et « after » sont des mots réservés MySQL : les backticks forcent Doctrine à les échapper
    // dans toutes les requêtes (sans eux, chaque INSERT échoue en erreur de syntaxe).
    #[ORM\Column(name: '`before`', type: Types::TEXT, nullable: true)]
    private ?string $before;

    #[ORM\Column(name: '`after`', type: Types::TEXT, nullable: true)]
    private ?string $after;

    public function __construct(Organization $organization, ?User $author, string $action, string $target, ?string $before = null, ?string $after = null)
    {
        $this->id = Uuid::v7();
        $this->organization = $organization;
        $this->author = $author;
        $this->action = $action;
        $this->target = $target;
        $this->before = $before;
        $this->after = $after;
        $this->date = new \DateTimeImmutable();
    }

    public function isSystem(): bool
    {
        return null === $this->author;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getOrganization(): Organization
    {
        return $this->organization;
    }

    public function getDate(): \DateTimeImmutable
    {
        return $this->date;
    }

    public function getAuthor(): ?User
    {
        return $this->author;
    }

    public function getAction(): string
    {
        return $this->action;
    }

    public function getTarget(): string
    {
        return $this->target;
    }

    public function getBefore(): ?string
    {
        return $this->before;
    }

    public function getAfter(): ?string
    {
        return $this->after;
    }
}
