<?php

namespace App\Enum;

enum ReplacementStatus: string
{
    case InProgress = 'in_progress';
    case Filled = 'filled';
    case Escalated = 'escalated';
    case Abandoned = 'abandoned';
}
