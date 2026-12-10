<?php

namespace App\Dto\Auth;

use Symfony\Component\Validator\Constraints as Assert;

/** Changement d'espace actif (organisation + rôle) pendant la session. */
final readonly class SwitchMembershipRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Uuid]
        public string $membership = '',
    ) {
    }
}
