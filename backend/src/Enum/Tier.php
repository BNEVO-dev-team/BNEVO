<?php

namespace App\Enum;

enum Tier: string
{
    case Discovery = 'discovery';
    case Essential = 'essential';
    case Premium = 'premium';
}
