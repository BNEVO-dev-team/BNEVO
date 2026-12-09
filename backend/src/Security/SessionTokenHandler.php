<?php

namespace App\Security;

use App\Repository\SessionRepository;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\Security\Core\Exception\BadCredentialsException;
use Symfony\Component\Security\Http\AccessToken\AccessTokenHandlerInterface;
use Symfony\Component\Security\Http\Authenticator\Passport\Badge\UserBadge;

/**
 * Authentifie une requête API à partir du jeton de session opaque (« Authorization: Bearer … »).
 *
 * Le jeton n'est jamais stocké en clair : on compare son empreinte SHA-256. Une session expirée,
 * ou celle d'un compte supprimé, est refusée (401).
 */
final readonly class SessionTokenHandler implements AccessTokenHandlerInterface
{
    public function __construct(
        private SessionRepository $sessions,
        private RequestStack $requestStack,
    ) {
    }

    public function getUserBadgeFrom(#[\SensitiveParameter] string $accessToken): UserBadge
    {
        $session = $this->sessions->findActiveByToken($accessToken);
        if (null === $session || $session->getUser()->isDeleted()) {
            throw new BadCredentialsException('Session invalide ou expirée.');
        }

        // La session courante (contexte actif, appareil) reste accessible pendant la requête.
        $this->requestStack->getCurrentRequest()?->attributes->set(CurrentSession::REQUEST_ATTRIBUTE, $session);

        $user = $session->getUser();

        return new UserBadge($user->getUserIdentifier(), static fn () => $user);
    }
}
