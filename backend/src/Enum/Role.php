<?php

namespace App\Enum;

enum Role: string
{
    case Organizer = 'organizer';
    case TeamLead = 'team_lead';
    case Volunteer = 'volunteer';
    case Observer = 'observer';
}
