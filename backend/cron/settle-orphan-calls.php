<?php declare(strict_types=1);
require dirname(__DIR__).'/bootstrap/app.php';
$count=$container->get(\Tolkora\Services\CallLifecycle::class)->settleOrphans();
fwrite(STDOUT,"settled {$count} orphan calls\n");
