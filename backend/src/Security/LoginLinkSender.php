<?php

namespace App\Security;

use App\Entity\LoginLink;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Mime\Address;
use Symfony\Component\Mime\Email;

/**
 * Envoie le lien de connexion. Le jeton en clair ne transite que par ce message :
 * il n'est jamais journalisé ni renvoyé dans la réponse HTTP.
 */
final readonly class LoginLinkSender
{
    public function __construct(
        private MailerInterface $mailer,
        private LoggerInterface $logger,
        #[Autowire(env: 'FRONTEND_URL')]
        private string $frontendUrl,
        #[Autowire(env: 'MAILER_FROM')]
        private string $from,
    ) {
    }

    public function send(LoginLink $link): void
    {
        $user = $link->getUser();
        $url = rtrim($this->frontendUrl, '/').'/connexion/lien/'.rawurlencode((string) $link->getPlainToken());

        if (null === $user->getEmail()) {
            // Envoi par SMS (EF-03) : à brancher sur un fournisseur SMS.
            $this->logger->warning('Lien de connexion non envoyé : envoi par SMS non implémenté.', ['user' => $user->getUserIdentifier()]);

            return;
        }

        $name = $user->getFirstName();
        $minutes = (int) round(($link->getExpiresAt()->getTimestamp() - time()) / 60);

        $this->mailer->send((new Email())
            ->from(Address::create($this->from))
            ->to($user->getEmail())
            ->subject('Votre lien de connexion Bénévo')
            ->text(<<<TXT
                Bonjour {$name},

                Pour vous connecter à Bénévo, ouvrez ce lien (valable {$minutes} minutes, utilisable une seule fois) :
                {$url}

                Si vous n'avez pas demandé de connexion, ignorez ce message : personne ne peut se connecter sans ce lien.
                TXT)
            ->html(\sprintf(
                '<p>Bonjour %s,</p><p><a href="%s">Se connecter à Bénévo</a></p><p>Ce lien est valable %d minutes et ne peut servir qu\'une fois.</p><p>Si vous n\'avez pas demandé de connexion, ignorez ce message.</p>',
                htmlspecialchars($name, \ENT_QUOTES),
                htmlspecialchars($url, \ENT_QUOTES),
                $minutes,
            )));
    }
}
