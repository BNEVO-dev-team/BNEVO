<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261209093851 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE action_point (id BINARY(16) NOT NULL, name VARCHAR(255) NOT NULL, lat DOUBLE PRECISION NOT NULL, lng DOUBLE PRECISION NOT NULL, event_id BINARY(16) NOT NULL, INDEX IDX_506B3F9871F7E88B (event_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE action_token (token VARCHAR(64) NOT NULL, type VARCHAR(20) NOT NULL, expires_at DATETIME NOT NULL, used_at DATETIME DEFAULT NULL, user_id BINARY(16) NOT NULL, assignment_id BINARY(16) DEFAULT NULL, request_id BINARY(16) DEFAULT NULL, INDEX IDX_B8F96D87A76ED395 (user_id), INDEX IDX_B8F96D87D19302F8 (assignment_id), INDEX IDX_B8F96D87427EB8A5 (request_id), PRIMARY KEY (token)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE app_user (id BINARY(16) NOT NULL, first_name VARCHAR(100) NOT NULL, last_name VARCHAR(100) NOT NULL, email VARCHAR(180) DEFAULT NULL, mobile VARCHAR(20) DEFAULT NULL, mobile_verified TINYINT NOT NULL, is_adult TINYINT NOT NULL, avatar_url VARCHAR(2048) DEFAULT NULL, two_factor_enabled TINYINT NOT NULL, created_at DATETIME NOT NULL, last_participation_at DATETIME DEFAULT NULL, deleted TINYINT NOT NULL, availability_by_event JSON NOT NULL, parental_consent_status VARCHAR(255) DEFAULT NULL, parental_consent_file_name VARCHAR(255) DEFAULT NULL, parental_consent_file_url VARCHAR(2048) DEFAULT NULL, parental_consent_submitted_at DATETIME DEFAULT NULL, UNIQUE INDEX UNIQ_88BDF3E9E7927C74 (email), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE assignment (id BINARY(16) NOT NULL, status VARCHAR(255) NOT NULL, source VARCHAR(20) NOT NULL, created_at DATETIME NOT NULL, confirmed_at DATETIME DEFAULT NULL, withdrawn_at DATETIME DEFAULT NULL, reason VARCHAR(255) DEFAULT NULL, reason_note LONGTEXT DEFAULT NULL, arrived_at DATETIME DEFAULT NULL, departed_at DATETIME DEFAULT NULL, absence_justification LONGTEXT DEFAULT NULL, shift_id BINARY(16) NOT NULL, volunteer_id BINARY(16) NOT NULL, INDEX IDX_30C544BABB70BC0E (shift_id), INDEX IDX_30C544BA8EFAB6B1 (volunteer_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE attachment (id BINARY(16) NOT NULL, name VARCHAR(255) NOT NULL, size INT NOT NULL, url VARCHAR(2048) DEFAULT NULL, event_id BINARY(16) NOT NULL, INDEX IDX_795FD9BB71F7E88B (event_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE audit_entry (id BINARY(16) NOT NULL, date DATETIME NOT NULL, action VARCHAR(100) NOT NULL, target VARCHAR(255) NOT NULL, `before` LONGTEXT DEFAULT NULL, after LONGTEXT DEFAULT NULL, organization_id BINARY(16) NOT NULL, author_id BINARY(16) DEFAULT NULL, INDEX idx_audit_org_date (organization_id, date), INDEX IDX_2C6AF98732C8A3DE (organization_id), INDEX IDX_2C6AF987F675F31B (author_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE availability_exception (id BINARY(16) NOT NULL, date DATE NOT NULL, note VARCHAR(255) DEFAULT NULL, user_id BINARY(16) NOT NULL, INDEX IDX_5E25FABA76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE device (id BINARY(16) NOT NULL, label VARCHAR(255) NOT NULL, last_active_at DATETIME NOT NULL, user_id BINARY(16) NOT NULL, INDEX IDX_92FB68EA76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE event (id BINARY(16) NOT NULL, title VARCHAR(255) NOT NULL, description LONGTEXT NOT NULL, location VARCHAR(255) NOT NULL, starts_at DATETIME NOT NULL, ends_at DATETIME NOT NULL, status VARCHAR(255) NOT NULL, registration_mode VARCHAR(255) NOT NULL, perks JSON NOT NULL, cover_image_url VARCHAR(2048) DEFAULT NULL, created_at DATETIME NOT NULL, organization_id BINARY(16) NOT NULL, INDEX IDX_3BAE0AA732C8A3DE (organization_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE invitation_link (id BINARY(16) NOT NULL, code VARCHAR(32) NOT NULL, label VARCHAR(255) NOT NULL, created_at DATETIME NOT NULL, expires_at DATETIME NOT NULL, max_uses INT DEFAULT NULL, uses INT NOT NULL, revoked TINYINT NOT NULL, approval_required TINYINT NOT NULL, organization_id BINARY(16) NOT NULL, event_id BINARY(16) DEFAULT NULL, UNIQUE INDEX UNIQ_FBAD55A577153098 (code), INDEX IDX_FBAD55A532C8A3DE (organization_id), INDEX IDX_FBAD55A571F7E88B (event_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE login_link (token VARCHAR(64) NOT NULL, expires_at DATETIME NOT NULL, used_at DATETIME DEFAULT NULL, user_id BINARY(16) NOT NULL, INDEX IDX_F0DE12B4A76ED395 (user_id), PRIMARY KEY (token)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE membership (id BINARY(16) NOT NULL, role VARCHAR(255) NOT NULL, user_id BINARY(16) NOT NULL, organization_id BINARY(16) NOT NULL, team_id BINARY(16) DEFAULT NULL, UNIQUE INDEX uniq_membership_user_org (user_id, organization_id), INDEX IDX_86FFD285A76ED395 (user_id), INDEX IDX_86FFD28532C8A3DE (organization_id), INDEX IDX_86FFD285296CD8AE (team_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE message (id BINARY(16) NOT NULL, text LONGTEXT NOT NULL, photo_url VARCHAR(2048) DEFAULT NULL, sent_at DATETIME NOT NULL, hidden TINYINT NOT NULL, event_id BINARY(16) NOT NULL, team_id BINARY(16) DEFAULT NULL, author_id BINARY(16) NOT NULL, INDEX idx_message_event_sent (event_id, sent_at), INDEX IDX_B6BD307F71F7E88B (event_id), INDEX IDX_B6BD307F296CD8AE (team_id), INDEX IDX_B6BD307FF675F31B (author_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE notification (id BINARY(16) NOT NULL, title VARCHAR(255) NOT NULL, message LONGTEXT NOT NULL, date DATETIME NOT NULL, is_read TINYINT NOT NULL, type VARCHAR(255) NOT NULL, link VARCHAR(2048) DEFAULT NULL, user_id BINARY(16) NOT NULL, INDEX idx_notification_user_read (user_id, is_read), INDEX IDX_BF5476CAA76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE organization (id BINARY(16) NOT NULL, name VARCHAR(255) NOT NULL, type VARCHAR(50) NOT NULL, logo_url VARCHAR(2048) DEFAULT NULL, rna VARCHAR(20) DEFAULT NULL, siren VARCHAR(20) DEFAULT NULL, privacy_notice LONGTEXT DEFAULT NULL, retention_months INT NOT NULL, created_at DATETIME NOT NULL, subscription_tier VARCHAR(255) NOT NULL, subscription_max_active_volunteers INT NOT NULL, subscription_monthly_sms_quota INT NOT NULL, subscription_sms_used_this_month INT NOT NULL, PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE recurring_slot (id BINARY(16) NOT NULL, weekday SMALLINT NOT NULL, start_time VARCHAR(5) NOT NULL, end_time VARCHAR(5) NOT NULL, user_id BINARY(16) NOT NULL, INDEX IDX_3E38D76A76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE replacement_request (id BINARY(16) NOT NULL, created_at DATETIME NOT NULL, wave INT NOT NULL, wave_started_at DATETIME DEFAULT NULL, status VARCHAR(255) NOT NULL, filled_at DATETIME DEFAULT NULL, shift_id BINARY(16) NOT NULL, withdrawn_assignment_id BINARY(16) NOT NULL, replacement_id BINARY(16) DEFAULT NULL, UNIQUE INDEX UNIQ_E8D34A9AFEA45DA8 (withdrawn_assignment_id), INDEX IDX_E8D34A9ABB70BC0E (shift_id), INDEX IDX_E8D34A9A9D25CF90 (replacement_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE satisfaction_response (id BINARY(16) NOT NULL, rating SMALLINT NOT NULL, would_return VARCHAR(10) NOT NULL, comment LONGTEXT DEFAULT NULL, date DATETIME NOT NULL, event_id BINARY(16) NOT NULL, user_id BINARY(16) NOT NULL, UNIQUE INDEX uniq_satisfaction_event_user (event_id, user_id), INDEX IDX_B55B837171F7E88B (event_id), INDEX IDX_B55B8371A76ED395 (user_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE shift (id BINARY(16) NOT NULL, position VARCHAR(255) NOT NULL, description LONGTEXT DEFAULT NULL, starts_at DATETIME NOT NULL, ends_at DATETIME NOT NULL, min_staff INT NOT NULL, max_staff INT NOT NULL, adults_only TINYINT NOT NULL, event_id BINARY(16) NOT NULL, team_id BINARY(16) NOT NULL, action_point_id BINARY(16) DEFAULT NULL, INDEX IDX_A50B3B4571F7E88B (event_id), INDEX IDX_A50B3B45296CD8AE (team_id), INDEX IDX_A50B3B4517FFBEC4 (action_point_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE shift_required_skill (shift_id BINARY(16) NOT NULL, skill_id BINARY(16) NOT NULL, INDEX IDX_4E19644BBB70BC0E (shift_id), INDEX IDX_4E19644B5585C142 (skill_id), PRIMARY KEY (shift_id, skill_id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE skill (id BINARY(16) NOT NULL, name VARCHAR(255) NOT NULL, proof_required TINYINT NOT NULL, has_expiry TINYINT NOT NULL, organization_id BINARY(16) NOT NULL, INDEX IDX_5E3DE47732C8A3DE (organization_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE solicitation (id BINARY(16) NOT NULL, wave INT NOT NULL, channels JSON NOT NULL, sent_at DATETIME NOT NULL, status VARCHAR(255) NOT NULL, responded_at DATETIME DEFAULT NULL, request_id BINARY(16) NOT NULL, volunteer_id BINARY(16) NOT NULL, INDEX IDX_4FA96783427EB8A5 (request_id), INDEX IDX_4FA967838EFAB6B1 (volunteer_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE team (id BINARY(16) NOT NULL, name VARCHAR(255) NOT NULL, organization_id BINARY(16) NOT NULL, INDEX IDX_C4E0A61F32C8A3DE (organization_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE user_session (id BINARY(16) NOT NULL, two_factor_passed TINYINT NOT NULL, expires_at DATETIME NOT NULL, user_id BINARY(16) NOT NULL, membership_id BINARY(16) NOT NULL, device_id BINARY(16) DEFAULT NULL, INDEX IDX_8849CBDEA76ED395 (user_id), INDEX IDX_8849CBDE1FB354CD (membership_id), INDEX IDX_8849CBDE94A4C7D4 (device_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('CREATE TABLE volunteer_skill (id BINARY(16) NOT NULL, status VARCHAR(255) NOT NULL, proof_name VARCHAR(255) DEFAULT NULL, proof_url VARCHAR(2048) DEFAULT NULL, expires_at DATETIME DEFAULT NULL, user_id BINARY(16) NOT NULL, skill_id BINARY(16) NOT NULL, UNIQUE INDEX uniq_volunteer_skill (user_id, skill_id), INDEX IDX_6C533985A76ED395 (user_id), INDEX IDX_6C5339855585C142 (skill_id), PRIMARY KEY (id)) DEFAULT CHARACTER SET utf8mb4');
        $this->addSql('ALTER TABLE action_point ADD CONSTRAINT FK_506B3F9871F7E88B FOREIGN KEY (event_id) REFERENCES event (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE action_token ADD CONSTRAINT FK_B8F96D87A76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE action_token ADD CONSTRAINT FK_B8F96D87D19302F8 FOREIGN KEY (assignment_id) REFERENCES assignment (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE action_token ADD CONSTRAINT FK_B8F96D87427EB8A5 FOREIGN KEY (request_id) REFERENCES replacement_request (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE assignment ADD CONSTRAINT FK_30C544BABB70BC0E FOREIGN KEY (shift_id) REFERENCES shift (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE assignment ADD CONSTRAINT FK_30C544BA8EFAB6B1 FOREIGN KEY (volunteer_id) REFERENCES app_user (id)');
        $this->addSql('ALTER TABLE attachment ADD CONSTRAINT FK_795FD9BB71F7E88B FOREIGN KEY (event_id) REFERENCES event (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE audit_entry ADD CONSTRAINT FK_2C6AF98732C8A3DE FOREIGN KEY (organization_id) REFERENCES organization (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE audit_entry ADD CONSTRAINT FK_2C6AF987F675F31B FOREIGN KEY (author_id) REFERENCES app_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE availability_exception ADD CONSTRAINT FK_5E25FABA76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE device ADD CONSTRAINT FK_92FB68EA76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE event ADD CONSTRAINT FK_3BAE0AA732C8A3DE FOREIGN KEY (organization_id) REFERENCES organization (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE invitation_link ADD CONSTRAINT FK_FBAD55A532C8A3DE FOREIGN KEY (organization_id) REFERENCES organization (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE invitation_link ADD CONSTRAINT FK_FBAD55A571F7E88B FOREIGN KEY (event_id) REFERENCES event (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE login_link ADD CONSTRAINT FK_F0DE12B4A76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE membership ADD CONSTRAINT FK_86FFD285A76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE membership ADD CONSTRAINT FK_86FFD28532C8A3DE FOREIGN KEY (organization_id) REFERENCES organization (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE membership ADD CONSTRAINT FK_86FFD285296CD8AE FOREIGN KEY (team_id) REFERENCES team (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE message ADD CONSTRAINT FK_B6BD307F71F7E88B FOREIGN KEY (event_id) REFERENCES event (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE message ADD CONSTRAINT FK_B6BD307F296CD8AE FOREIGN KEY (team_id) REFERENCES team (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE message ADD CONSTRAINT FK_B6BD307FF675F31B FOREIGN KEY (author_id) REFERENCES app_user (id)');
        $this->addSql('ALTER TABLE notification ADD CONSTRAINT FK_BF5476CAA76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE recurring_slot ADD CONSTRAINT FK_3E38D76A76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE replacement_request ADD CONSTRAINT FK_E8D34A9ABB70BC0E FOREIGN KEY (shift_id) REFERENCES shift (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE replacement_request ADD CONSTRAINT FK_E8D34A9AFEA45DA8 FOREIGN KEY (withdrawn_assignment_id) REFERENCES assignment (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE replacement_request ADD CONSTRAINT FK_E8D34A9A9D25CF90 FOREIGN KEY (replacement_id) REFERENCES app_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE satisfaction_response ADD CONSTRAINT FK_B55B837171F7E88B FOREIGN KEY (event_id) REFERENCES event (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE satisfaction_response ADD CONSTRAINT FK_B55B8371A76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE shift ADD CONSTRAINT FK_A50B3B4571F7E88B FOREIGN KEY (event_id) REFERENCES event (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE shift ADD CONSTRAINT FK_A50B3B45296CD8AE FOREIGN KEY (team_id) REFERENCES team (id)');
        $this->addSql('ALTER TABLE shift ADD CONSTRAINT FK_A50B3B4517FFBEC4 FOREIGN KEY (action_point_id) REFERENCES action_point (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE shift_required_skill ADD CONSTRAINT FK_4E19644BBB70BC0E FOREIGN KEY (shift_id) REFERENCES shift (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE shift_required_skill ADD CONSTRAINT FK_4E19644B5585C142 FOREIGN KEY (skill_id) REFERENCES skill (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE skill ADD CONSTRAINT FK_5E3DE47732C8A3DE FOREIGN KEY (organization_id) REFERENCES organization (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE solicitation ADD CONSTRAINT FK_4FA96783427EB8A5 FOREIGN KEY (request_id) REFERENCES replacement_request (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE solicitation ADD CONSTRAINT FK_4FA967838EFAB6B1 FOREIGN KEY (volunteer_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE team ADD CONSTRAINT FK_C4E0A61F32C8A3DE FOREIGN KEY (organization_id) REFERENCES organization (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE user_session ADD CONSTRAINT FK_8849CBDEA76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE user_session ADD CONSTRAINT FK_8849CBDE1FB354CD FOREIGN KEY (membership_id) REFERENCES membership (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE user_session ADD CONSTRAINT FK_8849CBDE94A4C7D4 FOREIGN KEY (device_id) REFERENCES device (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE volunteer_skill ADD CONSTRAINT FK_6C533985A76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE volunteer_skill ADD CONSTRAINT FK_6C5339855585C142 FOREIGN KEY (skill_id) REFERENCES skill (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE action_point DROP FOREIGN KEY FK_506B3F9871F7E88B');
        $this->addSql('ALTER TABLE action_token DROP FOREIGN KEY FK_B8F96D87A76ED395');
        $this->addSql('ALTER TABLE action_token DROP FOREIGN KEY FK_B8F96D87D19302F8');
        $this->addSql('ALTER TABLE action_token DROP FOREIGN KEY FK_B8F96D87427EB8A5');
        $this->addSql('ALTER TABLE assignment DROP FOREIGN KEY FK_30C544BABB70BC0E');
        $this->addSql('ALTER TABLE assignment DROP FOREIGN KEY FK_30C544BA8EFAB6B1');
        $this->addSql('ALTER TABLE attachment DROP FOREIGN KEY FK_795FD9BB71F7E88B');
        $this->addSql('ALTER TABLE audit_entry DROP FOREIGN KEY FK_2C6AF98732C8A3DE');
        $this->addSql('ALTER TABLE audit_entry DROP FOREIGN KEY FK_2C6AF987F675F31B');
        $this->addSql('ALTER TABLE availability_exception DROP FOREIGN KEY FK_5E25FABA76ED395');
        $this->addSql('ALTER TABLE device DROP FOREIGN KEY FK_92FB68EA76ED395');
        $this->addSql('ALTER TABLE event DROP FOREIGN KEY FK_3BAE0AA732C8A3DE');
        $this->addSql('ALTER TABLE invitation_link DROP FOREIGN KEY FK_FBAD55A532C8A3DE');
        $this->addSql('ALTER TABLE invitation_link DROP FOREIGN KEY FK_FBAD55A571F7E88B');
        $this->addSql('ALTER TABLE login_link DROP FOREIGN KEY FK_F0DE12B4A76ED395');
        $this->addSql('ALTER TABLE membership DROP FOREIGN KEY FK_86FFD285A76ED395');
        $this->addSql('ALTER TABLE membership DROP FOREIGN KEY FK_86FFD28532C8A3DE');
        $this->addSql('ALTER TABLE membership DROP FOREIGN KEY FK_86FFD285296CD8AE');
        $this->addSql('ALTER TABLE message DROP FOREIGN KEY FK_B6BD307F71F7E88B');
        $this->addSql('ALTER TABLE message DROP FOREIGN KEY FK_B6BD307F296CD8AE');
        $this->addSql('ALTER TABLE message DROP FOREIGN KEY FK_B6BD307FF675F31B');
        $this->addSql('ALTER TABLE notification DROP FOREIGN KEY FK_BF5476CAA76ED395');
        $this->addSql('ALTER TABLE recurring_slot DROP FOREIGN KEY FK_3E38D76A76ED395');
        $this->addSql('ALTER TABLE replacement_request DROP FOREIGN KEY FK_E8D34A9ABB70BC0E');
        $this->addSql('ALTER TABLE replacement_request DROP FOREIGN KEY FK_E8D34A9AFEA45DA8');
        $this->addSql('ALTER TABLE replacement_request DROP FOREIGN KEY FK_E8D34A9A9D25CF90');
        $this->addSql('ALTER TABLE satisfaction_response DROP FOREIGN KEY FK_B55B837171F7E88B');
        $this->addSql('ALTER TABLE satisfaction_response DROP FOREIGN KEY FK_B55B8371A76ED395');
        $this->addSql('ALTER TABLE shift DROP FOREIGN KEY FK_A50B3B4571F7E88B');
        $this->addSql('ALTER TABLE shift DROP FOREIGN KEY FK_A50B3B45296CD8AE');
        $this->addSql('ALTER TABLE shift DROP FOREIGN KEY FK_A50B3B4517FFBEC4');
        $this->addSql('ALTER TABLE shift_required_skill DROP FOREIGN KEY FK_4E19644BBB70BC0E');
        $this->addSql('ALTER TABLE shift_required_skill DROP FOREIGN KEY FK_4E19644B5585C142');
        $this->addSql('ALTER TABLE skill DROP FOREIGN KEY FK_5E3DE47732C8A3DE');
        $this->addSql('ALTER TABLE solicitation DROP FOREIGN KEY FK_4FA96783427EB8A5');
        $this->addSql('ALTER TABLE solicitation DROP FOREIGN KEY FK_4FA967838EFAB6B1');
        $this->addSql('ALTER TABLE team DROP FOREIGN KEY FK_C4E0A61F32C8A3DE');
        $this->addSql('ALTER TABLE user_session DROP FOREIGN KEY FK_8849CBDEA76ED395');
        $this->addSql('ALTER TABLE user_session DROP FOREIGN KEY FK_8849CBDE1FB354CD');
        $this->addSql('ALTER TABLE user_session DROP FOREIGN KEY FK_8849CBDE94A4C7D4');
        $this->addSql('ALTER TABLE volunteer_skill DROP FOREIGN KEY FK_6C533985A76ED395');
        $this->addSql('ALTER TABLE volunteer_skill DROP FOREIGN KEY FK_6C5339855585C142');
        $this->addSql('DROP TABLE action_point');
        $this->addSql('DROP TABLE action_token');
        $this->addSql('DROP TABLE app_user');
        $this->addSql('DROP TABLE assignment');
        $this->addSql('DROP TABLE attachment');
        $this->addSql('DROP TABLE audit_entry');
        $this->addSql('DROP TABLE availability_exception');
        $this->addSql('DROP TABLE device');
        $this->addSql('DROP TABLE event');
        $this->addSql('DROP TABLE invitation_link');
        $this->addSql('DROP TABLE login_link');
        $this->addSql('DROP TABLE membership');
        $this->addSql('DROP TABLE message');
        $this->addSql('DROP TABLE notification');
        $this->addSql('DROP TABLE organization');
        $this->addSql('DROP TABLE recurring_slot');
        $this->addSql('DROP TABLE replacement_request');
        $this->addSql('DROP TABLE satisfaction_response');
        $this->addSql('DROP TABLE shift');
        $this->addSql('DROP TABLE shift_required_skill');
        $this->addSql('DROP TABLE skill');
        $this->addSql('DROP TABLE solicitation');
        $this->addSql('DROP TABLE team');
        $this->addSql('DROP TABLE user_session');
        $this->addSql('DROP TABLE volunteer_skill');
    }
}
