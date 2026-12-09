<?php

namespace App\Tests\Unit\Entity;

use App\Entity\Event;
use App\Entity\InvitationLink;
use App\Entity\Organization;
use PHPUnit\Framework\TestCase;

final class InvitationLinkTest extends TestCase
{
    private Organization $organization;

    protected function setUp(): void
    {
        $this->organization = new Organization('Festival', 'association');
    }

    public function testGeneratedThroughTheOrganization(): void
    {
        $event = new Event($this->organization, 'Fête', new \DateTimeImmutable('2027-06-01 10:00'), new \DateTimeImmutable('2027-06-01 18:00'));

        $link = $this->organization->generateInvitationLink('Affiche', new \DateTimeImmutable('+1 month'), $event);

        self::assertSame($this->organization, $link->getOrganization());
        self::assertSame($event, $link->getEvent());
        self::assertContains($link, $this->organization->getInvitationLinks());
        self::assertMatchesRegularExpression('/^[0-9a-f]{16}$/', $link->getCode());
        self::assertSame(0, $link->getUses());
        self::assertFalse($link->isRevoked());
        self::assertFalse($link->isApprovalRequired(), 'Validation désactivée par défaut.');
        self::assertTrue($link->isUsable());
    }

    public function testCodesAreUnique(): void
    {
        $codes = [];
        for ($i = 0; $i < 50; ++$i) {
            $codes[] = $this->link()->getCode();
        }

        self::assertCount(50, array_unique($codes));
    }

    public function testUseCountsUntilMaxUses(): void
    {
        $link = $this->link()->setMaxUses(2);

        $link->use();
        $link->use();

        self::assertSame(2, $link->getUses());
        self::assertFalse($link->isUsable());

        $this->expectException(\DomainException::class);
        $link->use();
    }

    public function testUnlimitedWhenMaxUsesIsNull(): void
    {
        $link = $this->link();
        for ($i = 0; $i < 100; ++$i) {
            $link->use();
        }

        self::assertTrue($link->isUsable());
    }

    public function testExpiredLinkIsNotUsable(): void
    {
        $link = $this->link(new \DateTimeImmutable('-1 minute'));

        self::assertFalse($link->isUsable());
        $this->expectException(\DomainException::class);
        $link->use();
    }

    public function testUsabilityIsEvaluatedAtTheGivenDate(): void
    {
        $link = $this->link(new \DateTimeImmutable('2027-01-31 23:59'));

        self::assertTrue($link->isUsable(new \DateTimeImmutable('2027-01-31 23:58')));
        self::assertFalse($link->isUsable(new \DateTimeImmutable('2027-01-31 23:59')));
    }

    public function testRevokedLinkIsNotUsable(): void
    {
        $link = $this->link();
        $link->revoke();

        self::assertTrue($link->isRevoked());
        $this->expectException(\DomainException::class);
        $link->use();
    }

    private function link(?\DateTimeImmutable $expiresAt = null): InvitationLink
    {
        return new InvitationLink($this->organization, 'Affiche', $expiresAt ?? new \DateTimeImmutable('+1 month'));
    }
}
