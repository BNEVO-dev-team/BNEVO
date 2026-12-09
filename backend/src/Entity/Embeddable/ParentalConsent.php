<?php

namespace App\Entity\Embeddable;

use ApiPlatform\Metadata\ApiProperty;
use App\Enum\ValidationStatus;
use Doctrine\ORM\Mapping as ORM;

/**
 * Autorisation parentale d'un bénévole mineur (objet valeur, embarqué dans User).
 * Toutes les colonnes sont nullables : un statut null signifie « pas d'autorisation ».
 */
#[ORM\Embeddable]
#[ApiProperty(property: 'status', description: "État de l'autorisation : `declared`, `pending` (déposée, à valider), `validated` ou `rejected`. Validée par l'organisateur. Front : `statut`.")]
#[ApiProperty(property: 'fileName', description: 'Nom du fichier déposé. Front : `fichierNom`.')]
#[ApiProperty(property: 'fileUrl', description: 'URL du fichier déposé. Front : `fichierUrl`.')]
#[ApiProperty(property: 'submittedAt', description: 'Date de dépôt. Front : `deposeeLe`.')]
#[ApiProperty(property: 'empty', readable: false, writable: false)]
class ParentalConsent
{
    #[ORM\Column(nullable: true, enumType: ValidationStatus::class)]
    private ?ValidationStatus $status = null;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $fileName = null;

    #[ORM\Column(length: 2048, nullable: true)]
    private ?string $fileUrl = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $submittedAt = null;

    public function isEmpty(): bool
    {
        return null === $this->status;
    }

    public function getStatus(): ?ValidationStatus
    {
        return $this->status;
    }

    public function setStatus(?ValidationStatus $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function getFileName(): ?string
    {
        return $this->fileName;
    }

    public function setFileName(?string $fileName): static
    {
        $this->fileName = $fileName;

        return $this;
    }

    public function getFileUrl(): ?string
    {
        return $this->fileUrl;
    }

    public function setFileUrl(?string $fileUrl): static
    {
        $this->fileUrl = $fileUrl;

        return $this;
    }

    public function getSubmittedAt(): ?\DateTimeImmutable
    {
        return $this->submittedAt;
    }

    public function setSubmittedAt(?\DateTimeImmutable $submittedAt): static
    {
        $this->submittedAt = $submittedAt;

        return $this;
    }
}
