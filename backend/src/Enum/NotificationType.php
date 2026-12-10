<?php

namespace App\Enum;

enum NotificationType: string
{
    case Info = 'info';
    case Success = 'success';
    case Alert = 'alert';
    case Action = 'action';
}
