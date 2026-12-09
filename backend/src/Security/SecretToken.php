<?php

namespace App\Security;

/**
 * Jeton secret à usage d'authentification (lien de connexion, session).
 *
 * Seule l'empreinte SHA-256 est stockée en base : une fuite de la base ne donne pas de jeton utilisable.
 * Le jeton en clair n'existe qu'au moment de sa création, pour être transmis une seule fois à l'utilisateur.
 */
final readonly class SecretToken
{
    /** 32 octets aléatoires = 256 bits d'entropie. */
    private const int BYTES = 32;

    private function __construct(
        public string $plain,
        public string $hash,
    ) {
    }

    public static function generate(): self
    {
        $plain = bin2hex(random_bytes(self::BYTES));

        return new self($plain, self::hash($plain));
    }

    public static function hash(#[\SensitiveParameter] string $plain): string
    {
        return hash('sha256', $plain);
    }
}
