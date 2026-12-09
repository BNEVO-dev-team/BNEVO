<?php

namespace App\Enum;

enum EventStatus: string
{
    case Draft = 'draft';
    case Published = 'published';
    case Ongoing = 'ongoing';
    case Closed = 'closed';
    case Cancelled = 'cancelled';
}
