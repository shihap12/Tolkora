<?php declare(strict_types=1); return ['idle_seconds'=>(int)(getenv('SESSION_IDLE_SECONDS') ?: 1800),'absolute_seconds'=>(int)(getenv('SESSION_ABSOLUTE_SECONDS') ?: 604800)];
