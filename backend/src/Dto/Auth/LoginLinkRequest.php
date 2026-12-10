<?php

namespace App\Dto\Auth;

use Symfony\Component\Validator\Constraints as Assert;

/** Demande d'un lien de connexion (EF-03). */
final readonly class LoginLinkRequest
{
    public function __construct(
        /** Email ou numéro de mobile du compte. */
        #[Assert\NotBlank]
        #[Assert\Length(max: 180)]
        public string $identifier = '',
    ) {
    }
}
