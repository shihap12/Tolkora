<?php

declare(strict_types=1);

define('TOLKORA_BOOTSTRAP_ONLY', true);
require dirname(__DIR__) . '/backend/bootstrap/app.php';

$allowed = [
    'login.html',
    'app.html',
    'privacy.html',
];
$requested = (string) ($_GET['file'] ?? '');

if (!in_array($requested, $allowed, true)) {
    http_response_code(404);
    exit('Not found');
}

if (!$container->get(\Tolkora\Core\Session::class)->captchaVerified()) {
    header('Location: index.html', true, 302);
    exit;
}

$path = __DIR__ . DIRECTORY_SEPARATOR . $requested;
if (!is_file($path)) {
    http_response_code(404);
    exit('Not found');
}

header('Content-Type: text/html; charset=UTF-8');
readfile($path);
