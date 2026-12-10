<?php

namespace App\Entity\Embeddable;

use ApiPlatform\Metadata\ApiProperty;
use App\Enum\Tier;
use Doctrine\ORM\Mapping as ORM;

/**
 * Abonnement de l'organisation (objet valeur, embarqué dans Organization).
 */
#[ORM\Embeddable]
// Lecture seule champ par champ : le serializer met à jour l'objet existant attribut par attribut,
// un writable: false posé seulement sur Organization::subscription ne suffit pas.
#[ApiProperty(property: 'tier', description: 'Palier : `discovery` (découverte), `essential` (essentiel) ou `premium`. Front : `palier`.', writable: false)]
#[ApiProperty(property: 'maxActiveVolunteers', description: 'Plafond de bénévoles actifs ; `0` = illimité. Front : `maxBenevolesActifs`.', writable: false)]
#[ApiProperty(property: 'monthlySmsQuota', description: 'Nombre de SMS inclus par mois (utilisés par la cascade de remplacement, RG-06). Front : `smsQuotaMensuel`.', writable: false)]
#[ApiProperty(property: 'smsUsedThisMonth', description: 'SMS consommés ce mois-ci. Front : `smsUtilisesMois`.', writable: false)]
class Subscription
{
    #[ORM\Column(enumType: Tier::class)]
    private Tier $tier = Tier::Discovery;

    #[ORM\Column]
    private int $maxActiveVolunteers = 0;

    #[ORM\Column]
    private int $monthlySmsQuota = 0;

    #[ORM\Column]
    private int $smsUsedThisMonth = 0;

    public function getTier(): Tier
    {
        return $this->tier;
    }

    public function setTier(Tier $tier): static
    {
        $this->tier = $tier;

        return $this;
    }

    public function getMaxActiveVolunteers(): int
    {
        return $this->maxActiveVolunteers;
    }

    public function setMaxActiveVolunteers(int $maxActiveVolunteers): static
    {
        $this->maxActiveVolunteers = $maxActiveVolunteers;

        return $this;
    }

    public function getMonthlySmsQuota(): int
    {
        return $this->monthlySmsQuota;
    }

    public function setMonthlySmsQuota(int $monthlySmsQuota): static
    {
        $this->monthlySmsQuota = $monthlySmsQuota;

        return $this;
    }

    public function getSmsUsedThisMonth(): int
    {
        return $this->smsUsedThisMonth;
    }

    public function setSmsUsedThisMonth(int $smsUsedThisMonth): static
    {
        $this->smsUsedThisMonth = $smsUsedThisMonth;

        return $this;
    }
}
