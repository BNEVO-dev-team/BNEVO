<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261209144107 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Sessions authentifiées par empreinte de jeton ; contexte actif facultatif.';
    }

    public function up(Schema $schema): void
    {
        // Les sessions et liens existants n'ont pas de jeton haché : ils ne peuvent plus servir.
        $this->addSql('DELETE FROM user_session');
        $this->addSql('DELETE FROM login_link');
        $this->addSql('ALTER TABLE user_session DROP FOREIGN KEY `FK_8849CBDE1FB354CD`');
        $this->addSql('ALTER TABLE user_session ADD token_hash VARCHAR(64) NOT NULL, CHANGE membership_id membership_id BINARY(16) DEFAULT NULL');
        $this->addSql('ALTER TABLE user_session ADD CONSTRAINT FK_8849CBDE1FB354CD FOREIGN KEY (membership_id) REFERENCES membership (id) ON DELETE SET NULL');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_8849CBDEB3BC57DA ON user_session (token_hash)');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE user_session DROP FOREIGN KEY FK_8849CBDE1FB354CD');
        $this->addSql('DROP INDEX UNIQ_8849CBDEB3BC57DA ON user_session');
        $this->addSql('ALTER TABLE user_session DROP token_hash, CHANGE membership_id membership_id BINARY(16) NOT NULL');
        $this->addSql('ALTER TABLE user_session ADD CONSTRAINT `FK_8849CBDE1FB354CD` FOREIGN KEY (membership_id) REFERENCES membership (id) ON UPDATE NO ACTION ON DELETE CASCADE');
    }
}
