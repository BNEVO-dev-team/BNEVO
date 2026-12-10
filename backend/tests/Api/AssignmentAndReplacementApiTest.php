<?php

namespace App\Tests\Api;

use App\Entity\Assignment;
use App\Entity\ReplacementRequest;
use App\Entity\Shift;
use App\Entity\User;
use App\Enum\AssignmentStatus;
use App\Enum\Channel;
use App\Enum\WithdrawalReason;

final class AssignmentAndReplacementApiTest extends BnevoApiTestCase
{
    private Shift $shift;

    protected function setUp(): void
    {
        parent::setUp();
        $organization = $this->createOrganization();
        $this->shift = $this->createShift($this->createEvent($organization), $this->createTeam($organization));
    }

    public function testRegisterAVolunteer(): void
    {
        $user = $this->volunteer();

        $this->post('/api/assignments', ['shift' => $this->iri($this->shift), 'volunteer' => $this->iri($user)]);

        self::assertResponseStatusCodeSame(201);
        self::assertMatchesResourceItemJsonSchema(Assignment::class);
        self::assertJsonContains(['status' => 'registered', 'source' => 'inscription']);
        self::assertArrayNotHasKey('confirmedAt', $this->client->getResponse()->toArray(), 'Champ null omis.');
    }

    public function testUnknownSourceIsRejected(): void
    {
        $response = $this->post('/api/assignments', ['shift' => $this->iri($this->shift), 'volunteer' => $this->iri($this->volunteer()), 'source' => 'piratage']);

        self::assertResponseStatusCodeSame(422);
        self::assertArrayHasKey('source', $this->violations($response));
    }

    public function testLifecycleFieldsAreNotWritable(): void
    {
        $this->post('/api/assignments', [
            'shift' => $this->iri($this->shift),
            'volunteer' => $this->iri($this->volunteer()),
            'confirmedAt' => '2027-01-01T00:00:00+00:00',
            'arrivedAt' => '2027-01-01T00:00:00+00:00',
        ]);

        self::assertResponseStatusCodeSame(201);
        $data = $this->client->getResponse()->toArray();
        self::assertArrayNotHasKey('confirmedAt', $data);
        self::assertArrayNotHasKey('arrivedAt', $data);
    }

    public function testNoUpdateOrDeleteOnAssignments(): void
    {
        $assignment = $this->save(new Assignment($this->shift, $this->volunteer()));

        $this->patch($this->iri($assignment), ['status' => 'present']);
        self::assertResponseStatusCodeSame(405);

        $this->delete($this->iri($assignment));
        self::assertResponseStatusCodeSame(405);
    }

    public function testAssignmentsAppearOnTheShift(): void
    {
        $assignment = $this->save(new Assignment($this->shift, $this->volunteer()));
        $this->em()->clear();

        $data = $this->get($this->iri($this->shift))->toArray();

        self::assertSame([$this->iri($assignment)], $data['assignments']);
    }

    public function testReplacementRequestAndSolicitationsAreReadable(): void
    {
        $withdrawn = new Assignment($this->shift, $this->createUser('Alex'), Assignment::SOURCE_REGISTRATION, AssignmentStatus::Confirmed);
        $withdrawn->withdraw(WithdrawalReason::Health, 'Grippe');
        $request = new ReplacementRequest($withdrawn);
        [$solicitation] = $request->launchWave([$this->createUser('Sam')], [Channel::Notification, Channel::Sms]);
        $this->save($withdrawn, $request);

        $this->get($this->iri($request));
        self::assertResponseIsSuccessful();
        self::assertJsonContains([
            'status' => 'in_progress',
            'wave' => 1,
            'open' => true,
            'shift' => $this->iri($this->shift),
            'withdrawnAssignment' => $this->iri($withdrawn),
            'solicitations' => [$this->iri($solicitation)],
        ]);

        $this->get($this->iri($solicitation));
        self::assertResponseIsSuccessful();
        self::assertJsonContains(['status' => 'sent', 'wave' => 1, 'channels' => ['notification', 'sms']]);

        $this->get($this->iri($withdrawn));
        self::assertJsonContains(['status' => 'withdrawn', 'reason' => 'health', 'reasonNote' => 'Grippe']);
    }

    public function testReplacementResourcesAreReadOnly(): void
    {
        $this->post('/api/replacement_requests', []);
        self::assertResponseStatusCodeSame(405);

        $this->post('/api/solicitations', []);
        self::assertResponseStatusCodeSame(405);
    }

    /** Bénévole membre de l'organisation du créneau (condition pour y être inscrit). */
    private function volunteer(): User
    {
        $user = $this->createUser();
        $this->join($user, $this->managed($this->shift)->getEvent()->getOrganization());

        return $user;
    }
}