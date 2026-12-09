<?php

namespace App\Tests\Api;

use ApiPlatform\Metadata\Resource\Factory\ResourceMetadataCollectionFactoryInterface;

/**
 * Garde-fous sur la documentation OpenAPI : toute ressource et tout champ exposés sont décrits,
 * et les données sensibles (jetons, sessions) ne sont pas exposées.
 */
final class DocumentationTest extends BnevoApiTestCase
{
    private const array RESOURCES = [
        'ActionPoint', 'Assignment', 'Attachment', 'AuditEntry', 'AvailabilityException', 'Device', 'Event',
        'InvitationLink', 'Membership', 'Message', 'Notification', 'Organization', 'RecurringSlot',
        'ReplacementRequest', 'SatisfactionResponse', 'Shift', 'Skill', 'Solicitation', 'Team', 'User', 'VolunteerSkill',
    ];

    /** Schémas fournis par API Platform lui-même (erreurs, pagination). */
    private const array FRAMEWORK_SCHEMAS = ['Error', 'ConstraintViolation', 'HydraItemBaseSchema', 'HydraCollectionBaseSchema'];

    /** @var array<string, mixed> */
    private array $openApi;

    protected function setUp(): void
    {
        parent::setUp();
        $this->openApi = $this->client->request('GET', '/api/docs', ['headers' => ['Accept' => 'application/vnd.openapi+json']])->toArray();
    }

    public function testApiIsDescribed(): void
    {
        self::assertSame('Bénévo API', $this->openApi['info']['title']);
        self::assertStringContainsString('à implémenter', $this->openApi['info']['description']);
    }

    public function testEveryResourceIsExposedWithADescription(): void
    {
        $tags = array_column($this->openApi['tags'] ?? [], 'description', 'name');
        $schemas = $this->openApi['components']['schemas'];

        foreach (self::RESOURCES as $resource) {
            // Une ressource en lecture seule n'a que son schéma de sortie « .jsonld ».
            $schema = $schemas[$resource] ?? $schemas["$resource.jsonld"] ?? null;
            self::assertNotNull($schema, "Ressource $resource absente.");
            $description = $tags[$resource] ?? $schema['description'] ?? '';
            self::assertNotSame('', $description, "Ressource $resource sans description.");
        }
    }

    public function testEveryFieldIsDescribed(): void
    {
        $missing = [];
        foreach ($this->openApi['components']['schemas'] as $name => $schema) {
            if ($this->isFrameworkSchema($name)) {
                continue;
            }
            foreach ($this->properties($schema) as $property => $definition) {
                if (!str_starts_with($property, '@') && empty($definition['description'])) {
                    $missing[] = "$name.$property";
                }
            }
        }

        self::assertSame([], $missing, 'Champs sans description.');
    }

    public function testSensitiveResourcesAreNotExposed(): void
    {
        $paths = implode("\n", array_keys($this->openApi['paths']));

        foreach (['login_link', 'action_token', 'session'] as $hidden) {
            self::assertStringNotContainsString($hidden, $paths);
        }
    }

    public function testReadOnlyFieldsAreFlaggedInTheSchema(): void
    {
        $organization = $this->properties($this->openApi['components']['schemas']['Organization']);

        self::assertTrue($organization['subscription']['readOnly'] ?? false, 'L\'abonnement doit être en lecture seule.');
    }

    /**
     * Sécurité par défaut : toute opération exposée déclare explicitement qui y a droit.
     * Une ressource ajoutée sans règle fait échouer ce test.
     */
    public function testEveryOperationDeclaresItsSecurity(): void
    {
        /** Opérations publiques assumées. */
        $public = ['App\Entity\User::_api_/users{._format}_post'];

        $factory = static::getContainer()->get(ResourceMetadataCollectionFactoryInterface::class);
        $missing = [];
        foreach (self::RESOURCES as $resource) {
            foreach ($factory->create("App\\Entity\\$resource") as $metadata) {
                foreach ($metadata->getOperations() ?? [] as $name => $operation) {
                    $id = "App\\Entity\\$resource::$name";
                    if (null === $operation->getSecurity() && null === $operation->getSecurityPostDenormalize() && !\in_array($id, $public, true)) {
                        $missing[] = $id;
                    }
                }
            }
        }

        self::assertSame([], $missing, 'Opérations sans règle de sécurité.');
    }

    public function testSwaggerUiIsServed(): void
    {
        $this->client->request('GET', '/api', ['headers' => ['Accept' => 'text/html']]);

        self::assertResponseIsSuccessful();
        self::assertResponseHeaderSame('content-type', 'text/html; charset=UTF-8');
    }

    private function isFrameworkSchema(string $name): bool
    {
        foreach (self::FRAMEWORK_SCHEMAS as $prefix) {
            if (str_starts_with($name, $prefix)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param array<string, mixed> $schema
     *
     * @return array<string, array<string, mixed>>
     */
    private function properties(array $schema): array
    {
        $properties = $schema['properties'] ?? [];
        foreach ($schema['allOf'] ?? [] as $part) {
            $properties += $part['properties'] ?? [];
        }

        return $properties;
    }
}
