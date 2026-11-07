<?php

declare(strict_types=1);

use Tolkora\Core\Config;
use Tolkora\Core\Container;
use Tolkora\Core\Database;
use Tolkora\Core\Env;
use Tolkora\Core\Request;
use Tolkora\Core\Response;
use Tolkora\Core\Router;
use Tolkora\Core\Session;
use Tolkora\Middleware\SecurityHeaders;

if (is_file(dirname(__DIR__) . '/vendor/autoload.php')) {
    require dirname(__DIR__) . '/vendor/autoload.php';
} else {
    spl_autoload_register(static function (string $class): void {
        $prefix = 'Tolkora\\';
        if (!str_starts_with($class, $prefix)) {
            return;
        }

        $file = dirname(__DIR__) . '/src/'
            . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
        if (is_file($file)) {
            require $file;
        }
    });
}

Env::load(dirname(__DIR__) . '/.env');

$config = new Config([
    'app' => require dirname(__DIR__) . '/config/app.php',
    'database' => require dirname(__DIR__) . '/config/database.php',
    'google' => require dirname(__DIR__) . '/config/google.php',
    'security' => require dirname(__DIR__) . '/config/security.php',
    'limits' => require dirname(__DIR__) . '/config/limits.php',
]);
$container = new Container();
$container->set(Config::class, $config);
$container->set(Database::class, static fn (): Database => new Database($config));
$container->set(PDO::class, static fn (): PDO => $container->get(Database::class)->pdo());
$container->set(\Tolkora\Services\HttpClient::class, static fn (): \Tolkora\Services\HttpClient => new \Tolkora\Services\CurlHttpClient());
$container->set(\Tolkora\Services\GeminiTokenService::class, static fn (): \Tolkora\Services\GeminiTokenService => new \Tolkora\Services\GeminiTokenService($config, $container->get(\Tolkora\Services\HttpClient::class), $container->get(\Tolkora\Core\Clock::class)));
$container->set(\Tolkora\Repositories\UserStore::class, static fn () => $container->get(\Tolkora\Repositories\User::class));
$container->set(\Tolkora\Core\Clock::class, new \Tolkora\Core\Clock());
$container->set(\Tolkora\Services\TokenVerifier::class, static fn (): \Tolkora\Services\TokenVerifier =>
    new \Tolkora\Services\GoogleTokenVerifier(
        $config,
        new \Tolkora\Services\GoogleJwksProvider(),
        $container->get(\Tolkora\Core\Clock::class)
    )
);
$container->set(
    \Tolkora\Core\SessionHandlerDb::class,
    static fn (): \Tolkora\Core\SessionHandlerDb => new \Tolkora\Core\SessionHandlerDb(
        $container->get(PDO::class),
        (int) $config->get('session.absolute_seconds', 604800)
    )
);
$container->set(Session::class, new Session());
if (PHP_SAPI !== 'cli') { session_set_save_handler($container->get(\Tolkora\Core\SessionHandlerDb::class), true); } $container->get(Session::class)->start();
SecurityHeaders::apply();

if (PHP_SAPI === 'cli') {
    return;
}

$request = Request::capture();
$requestId = bin2hex(random_bytes(16));
$request = new Request(
    $request->method,
    $request->path,
    $request->headers + ['x-request-id' => $requestId],
    $request->query,
    $request->body,
    $request->userId,
    $request->cookies
);

if (in_array($request->method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
    $origin = $request->headers['origin'] ?? '';
    $allowed = $config->get('security.allowed_origin', '');
    if ($origin !== '' && $allowed !== '' && $origin !== $allowed) {
        Response::error('FORBIDDEN', 'Origin not allowed', $requestId, 403);
    }

    if ($request->path === '/api/v1/auth/google') {
        $csrf = (string) ($request->body['g_csrf_token'] ?? '');
        if ($csrf === '' || !hash_equals((string) ($_COOKIE['g_csrf_token'] ?? ''), $csrf)) {
            Response::error('CSRF_INVALID', 'CSRF validation failed', $requestId, 403);
        }
    } elseif (!$container->get(Session::class)->validCsrf($request->headers['x-csrf-token'] ?? null)) {
        Response::error('CSRF_INVALID', 'CSRF validation failed', $requestId, 403);
    }
}

$router = new Router();
require dirname(__DIR__) . '/routes/api.php';

try {
    $router->dispatch($request);
} catch (\Tolkora\Exceptions\Http $exception) {
    Response::error($exception->errorCode, $exception->getMessage(), $requestId, $exception->status);
} catch (\Throwable $exception) {
    error_log($exception->getMessage());
    Response::error('INTERNAL_ERROR', 'An internal error occurred', $requestId, 500);
}
