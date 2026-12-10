<?php

namespace App\Security;

use App\Entity\Session;
use Symfony\Component\HttpFoundation\RequestStack;

/**
 * Session de connexion de la requête en cours, posée par SessionTokenHandler.
 *
 * Stockée dans les attributs de la requête plutôt que dans le service : rien ne fuit d'une requête
 * à l'autre quand FrankenPHP garde le noyau en mémoire (mode worker).
 */
final readonly class CurrentSession
{
    public const string REQUEST_ATTRIBUTE = '_bnevo_session';

    public function __construct(private RequestStack $requestStack)
    {
    }

    public function get(): ?Session
    {
        $session = $this->requestStack->getCurrentRequest()?->attributes->get(self::REQUEST_ATTRIBUTE);

        return $session instanceof Session ? $session : null;
    }
}
