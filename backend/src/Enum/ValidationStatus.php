<?php

namespace App\Enum;

enum ValidationStatus: string
{
    case Declared = 'declared';
    case Pending = 'pending';
    case Validated = 'validated';
    case Rejected = 'rejected';
}
