<?php

namespace App\Enum;

enum Channel: string
{
    case Notification = 'notification';
    case Email = 'email';
    case Sms = 'sms';
}
