<?php

namespace App\Enum;

enum WithdrawalReason: string
{
    case Personal = 'personal';
    case Health = 'health';
    case Transport = 'transport';
    case Work = 'work';
    case Other = 'other';
}
