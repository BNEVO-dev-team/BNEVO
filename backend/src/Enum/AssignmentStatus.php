<?php

namespace App\Enum;

enum AssignmentStatus: string
{
    case Proposed = 'proposed';
    case Registered = 'registered';
    case Confirmed = 'confirmed';
    case AtRisk = 'at_risk';
    case Withdrawn = 'withdrawn';
    case Replaced = 'replaced';
    case Present = 'present';
    case Absent = 'absent';
    case Waitlisted = 'waitlisted';
    case Pending = 'pending';
}
