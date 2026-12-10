<?php

namespace App\Enum;

enum SolicitationStatus: string
{
    case Sent = 'sent';
    case Accepted = 'accepted';
    case Declined = 'declined';
    case Expired = 'expired';
    case FilledByOther = 'filled_by_other';
}
