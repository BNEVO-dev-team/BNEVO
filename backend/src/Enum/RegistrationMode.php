<?php

namespace App\Enum;

enum RegistrationMode: string
{
    case Open = 'open';
    case ByProposal = 'by_proposal';
}
