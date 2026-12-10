<?php

namespace App\Dto\Auth;

use Symfony\Component\Validator\Constraints as Assert;

/** Ouverture d'une session avec le jeton reçu dans le lien de connexion. */
final readonly class OpenSessionRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Length(max: 128)]
        public string $token = '',
        /** Identifiant (UUID) de l'appartenance à activer ; par défaut la première. */
        #[Assert\Uuid]
        public ?string $membership = null,
    ) {
    }
}
