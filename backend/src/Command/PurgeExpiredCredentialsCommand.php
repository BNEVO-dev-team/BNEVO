<?php

namespace App\Command;

use App\Repository\LoginLinkRepository;
use App\Repository\SessionRepository;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Supprime les sessions expirées et les liens de connexion périmés (minimisation des données).
 * À planifier une fois par jour (cron, ou Scheduler).
 */
#[AsCommand(name: 'app:security:purge', description: 'Supprime les sessions expirées et les liens de connexion périmés.')]
final readonly class PurgeExpiredCredentialsCommand
{
    public function __construct(
        private SessionRepository $sessions,
        private LoginLinkRepository $loginLinks,
    ) {
    }

    public function __invoke(SymfonyStyle $io): int
    {
        $sessions = $this->sessions->purgeExpired();
        $links = $this->loginLinks->purgeExpired();

        $io->success(\sprintf('%d session(s) et %d lien(s) de connexion supprimés.', $sessions, $links));

        return 0;
    }
}
