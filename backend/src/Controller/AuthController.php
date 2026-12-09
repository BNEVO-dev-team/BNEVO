<?php

namespace App\Controller;

use ApiPlatform\Metadata\IriConverterInterface;
use App\Dto\Auth\LoginLinkRequest;
use App\Dto\Auth\OpenSessionRequest;
use App\Dto\Auth\SwitchMembershipRequest;
use App\Entity\LoginLink;
use App\Entity\Membership;
use App\Entity\Session;
use App\Entity\User;
use App\Repository\LoginLinkRepository;
use App\Repository\UserRepository;
use App\Security\CurrentSession;
use App\Security\LoginLinkSender;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Component\Uid\Uuid;

/**
 * Connexion sans mot de passe (EF-03) :
 * 1. POST /api/auth/login-link : le lien est envoyé à l'utilisateur ;
 * 2. POST /api/auth/session : le jeton du lien est échangé contre un jeton de session ;
 * 3. les appels suivants envoient « Authorization: Bearer <jeton de session> ».
 */
#[Route('/api/auth', name: 'auth_', format: 'json')]
final class AuthController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly IriConverterInterface $iris,
    ) {
    }

    /**
     * Réponse identique que le compte existe ou non : on ne révèle pas qui est inscrit.
     */
    #[Route('/login-link', name: 'login_link', methods: ['POST'])]
    public function requestLoginLink(
        #[MapRequestPayload] LoginLinkRequest $payload,
        Request $request,
        UserRepository $users,
        LoginLinkSender $sender,
        #[Target('login_link_ip')] RateLimiterFactoryInterface $ipLimiter,
        #[Target('login_link_identifier')] RateLimiterFactoryInterface $identifierLimiter,
    ): Response {
        $this->throttle($ipLimiter, (string) $request->getClientIp());
        $this->throttle($identifierLimiter, hash('sha256', mb_strtolower(preg_replace('/\s+/', '', $payload->identifier))));

        $user = $users->findOneByLoginIdentifier($payload->identifier);
        if (null !== $user) {
            $link = new LoginLink($user);
            $this->em->persist($link);
            $this->em->flush();
            $sender->send($link);
        }

        return $this->noStore(new JsonResponse(
            ['message' => 'Si un compte correspond, un lien de connexion vient d\'être envoyé. Il est valable 15 minutes.'],
            Response::HTTP_ACCEPTED,
        ));
    }

    #[Route('/session', name: 'open_session', methods: ['POST'])]
    public function openSession(
        #[MapRequestPayload] OpenSessionRequest $payload,
        Request $request,
        LoginLinkRepository $links,
        #[Target('open_session_ip')] RateLimiterFactoryInterface $ipLimiter,
    ): Response {
        $this->throttle($ipLimiter, (string) $request->getClientIp());

        $link = $links->consume($payload->token);
        if (null === $link) {
            $reason = $links->failureReason($payload->token);

            return $this->noStore(new JsonResponse([
                'error' => $reason,
                'message' => match ($reason) {
                    'utilise' => 'Ce lien a déjà été utilisé. Demandez-en un nouveau.',
                    'expire' => 'Ce lien a expiré. Demandez-en un nouveau.',
                    default => 'Lien de connexion invalide.',
                },
            ], Response::HTTP_UNAUTHORIZED));
        }

        $user = $link->getUser();
        if ($user->isDeleted()) {
            return $this->noStore(new JsonResponse(['error' => 'introuvable', 'message' => 'Lien de connexion invalide.'], Response::HTTP_UNAUTHORIZED));
        }

        $membership = null !== $payload->membership
            ? $this->membershipOf($user, $payload->membership)
            : ($user->getMemberships()->first() ?: null);

        $session = new Session($user, $membership);
        $this->em->persist($session);
        $this->em->flush();

        return $this->noStore(new JsonResponse([
            'token' => $session->getPlainToken(),
            'expiresAt' => $session->getExpiresAt()->format(\DATE_ATOM),
            'twoFactorRequired' => $user->isTwoFactorEnabled(),
        ] + $this->describe($session), Response::HTTP_CREATED));
    }

    #[Route('/me', name: 'me', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED')]
    public function me(CurrentSession $current): Response
    {
        return $this->noStore(new JsonResponse($this->describe($this->requireSession($current))));
    }

    /** Change l'espace actif (organisation + rôle) de la session. */
    #[Route('/session', name: 'switch_membership', methods: ['PATCH'])]
    #[IsGranted('IS_AUTHENTICATED')]
    public function switchMembership(#[MapRequestPayload] SwitchMembershipRequest $payload, CurrentSession $current): Response
    {
        $session = $this->requireSession($current);
        $session->setMembership($this->membershipOf($session->getUser(), $payload->membership));
        $this->em->flush();

        return $this->noStore(new JsonResponse($this->describe($session)));
    }

    #[Route('/logout', name: 'logout', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED')]
    public function logout(CurrentSession $current): Response
    {
        $this->em->remove($this->requireSession($current));
        $this->em->flush();

        return $this->noStore(new Response(null, Response::HTTP_NO_CONTENT));
    }

    /** @return array<string, mixed> */
    private function describe(Session $session): array
    {
        $user = $session->getUser();

        return [
            'user' => $this->iris->getIriFromResource($user),
            'firstName' => $user->getFirstName(),
            'lastName' => $user->getLastName(),
            'activeMembership' => null !== $session->getMembership() ? $this->iris->getIriFromResource($session->getMembership()) : null,
            'memberships' => $user->getMemberships()->map(fn (Membership $m) => [
                'membership' => $this->iris->getIriFromResource($m),
                'organization' => $this->iris->getIriFromResource($m->getOrganization()),
                'organizationName' => $m->getOrganization()->getName(),
                'role' => $m->getRole()->value,
                'team' => null !== $m->getTeam() ? $this->iris->getIriFromResource($m->getTeam()) : null,
            ])->getValues(),
            'sessionExpiresAt' => $session->getExpiresAt()->format(\DATE_ATOM),
        ];
    }

    private function membershipOf(User $user, string $id): Membership
    {
        foreach ($user->getMemberships() as $membership) {
            if ($membership->getId()->equals(Uuid::fromString($id))) {
                return $membership;
            }
        }

        throw $this->createAccessDeniedException('Cette appartenance n\'est pas la vôtre.');
    }

    private function requireSession(CurrentSession $current): Session
    {
        return $current->get() ?? throw $this->createAccessDeniedException();
    }

    private function throttle(RateLimiterFactoryInterface $factory, string $key): void
    {
        $limit = $factory->create($key)->consume();
        if (!$limit->isAccepted()) {
            throw new TooManyRequestsHttpException($limit->getRetryAfter()->getTimestamp() - time(), 'Trop de tentatives. Réessayez dans quelques minutes.');
        }
    }

    /** Les réponses contenant un jeton ne doivent être gardées par aucun cache. */
    private function noStore(Response $response): Response
    {
        $response->headers->set('Cache-Control', 'no-store');

        return $response;
    }
}
