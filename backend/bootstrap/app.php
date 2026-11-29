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
use Tolkora\Core\RequestSecurity;
use Tolkora\Middleware\SecurityHeaders;
use Tolkora\Middleware\RateLimit;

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
    'gemini' => require dirname(__DIR__) . '/config/gemini.php',
    'security' => require dirname(__DIR__) . '/config/security.php',
    'limits' => require dirname(__DIR__) . '/config/limits.php',
    'mail' => require dirname(__DIR__) . '/config/mail.php',
    'turnstile' => require dirname(__DIR__) . '/config/turnstile.php',
]);
if (PHP_SAPI !== 'cli') {
    // Never print PHP errors or stack traces to visitors (they are written to the error log instead).
    ini_set('display_errors', '0');
    set_exception_handler(static function (\Throwable $e): void {
        $status = 500;
        $code = 'INTERNAL_ERROR';
        $message = 'Unexpected error';
        if ($e instanceof \Tolkora\Exceptions\Http) {
            $status = $e->status;
            $code = $e->errorCode;
            $message = $e->getMessage();
        } elseif ($e instanceof \PDOException) {
            $status = 503;
            $code = 'SERVICE_BUSY';
            $message = 'Service is busy, please retry in a moment';
        }
        error_log(get_class($e) . ': ' . $e->getMessage());
        if (!headers_sent()) {
            http_response_code($status);
            header('Content-Type: application/json; charset=utf-8');
            if ($status === 503) {
                header('Retry-After: 2');
            }
        }
        echo json_encode(['ok' => false, 'error' => ['code' => $code, 'message' => $message, 'details' => []]]);
    });
}
$container = new Container();
$container->set(Config::class, $config);
$container->set(Database::class, static fn (): Database => new Database($config));
$container->set(PDO::class, static fn (): PDO => $container->get(Database::class)->pdo());
$container->set(RateLimit::class, static fn (): RateLimit => new RateLimit($container->get(PDO::class), $config));
$container->set(\Tolkora\Http\HttpClient::class, static fn (): \Tolkora\Http\HttpClient => new \Tolkora\Http\CurlHttpClient());
$container->set(\Tolkora\Services\GeminiTokenService::class, static fn (): \Tolkora\Services\GeminiTokenService => new \Tolkora\Services\GeminiTokenService($config, $container->get(\Tolkora\Http\HttpClient::class), $container->get(\Tolkora\Core\Clock::class)));
$container->set(\Tolkora\Services\GeminiChatService::class, static fn (): \Tolkora\Services\GeminiChatService => new \Tolkora\Services\GeminiChatService($config, $container->get(\Tolkora\Http\HttpClient::class)));
$container->set(\Tolkora\Services\CorrectionGeneratorService::class, static fn (): \Tolkora\Services\CorrectionGeneratorService => new \Tolkora\Services\CorrectionGeneratorService($config, $container->get(\Tolkora\Http\HttpClient::class)));
$container->set(\Tolkora\Repositories\Correction::class, static fn (): \Tolkora\Repositories\Correction => new \Tolkora\Repositories\Correction($container->get(PDO::class)));
$container->set(\Tolkora\Repositories\Message::class, static fn (): \Tolkora\Repositories\Message => new \Tolkora\Repositories\Message($container->get(PDO::class)));
$container->set(\Tolkora\Repositories\Conversation::class, static fn (): \Tolkora\Repositories\Conversation => new \Tolkora\Repositories\Conversation($container->get(PDO::class)));
$container->set(\Tolkora\Services\ModelPool::class, static fn (): \Tolkora\Services\ModelPool => new \Tolkora\Services\ModelPool($container->get(PDO::class), $config));
$container->set(\Tolkora\Services\AiReplyService::class, static fn (): \Tolkora\Services\AiReplyService => new \Tolkora\Services\AiReplyService($container->get(\Tolkora\Services\ModelPool::class), $container->get(\Tolkora\Services\GeminiChatService::class), $container->get(\Tolkora\Services\CorrectionGeneratorService::class), $container->get(\Tolkora\Http\HttpClient::class), $container->get(\Tolkora\Http\HttpClient::class)));
$container->set(\Tolkora\Controllers\Chat::class, static fn (): \Tolkora\Controllers\Chat => new \Tolkora\Controllers\Chat($container->get(Database::class), $container->get(Session::class), $container->get(\Tolkora\Repositories\Conversation::class), $container->get(\Tolkora\Repositories\Message::class), $container->get(\Tolkora\Repositories\Correction::class), $container->get(\Tolkora\Services\AiReplyService::class)));
$container->set(\Tolkora\Controllers\CorrectionGenerator::class, static fn (): \Tolkora\Controllers\CorrectionGenerator => new \Tolkora\Controllers\CorrectionGenerator($container->get(Database::class), $container->get(Session::class), $container->get(\Tolkora\Repositories\Conversation::class), $container->get(\Tolkora\Repositories\Message::class), $container->get(\Tolkora\Repositories\Correction::class), $container->get(\Tolkora\Services\AiReplyService::class)));
$container->set(\Tolkora\Repositories\UserRepository::class, static fn () => $container->get(\Tolkora\Repositories\User::class));
$container->set(\Tolkora\Core\Clock::class, new \Tolkora\Core\Clock());
$container->set(
    \Tolkora\Core\Logger::class,
    static fn (): \Tolkora\Core\Logger => new \Tolkora\Core\Logger(
        dirname(__DIR__) . '/storage/logs/app.log'
    )
);
$container->set(
    \Tolkora\Services\MailService::class,
    static function () use ($container, $config): \Tolkora\Services\MailService {
        return $config->get('mail.driver', 'log') === 'stub'
            ? new \Tolkora\Services\StubMailService()
            : new \Tolkora\Services\LogMailService(
                $container->get(\Tolkora\Core\Logger::class)
            );
    }
);
$container->set(\Tolkora\Services\TokenVerifier::class, static fn (): \Tolkora\Services\TokenVerifier =>
    new \Tolkora\Services\GoogleTokenVerifier(
        $config,
        new \Tolkora\Services\GoogleJwksProvider(),
        $container->get(\Tolkora\Core\Clock::class)
    ));
$container->set(
    \Tolkora\Core\SessionHandlerDb::class,
    static fn (): \Tolkora\Core\SessionHandlerDb => new \Tolkora\Core\SessionHandlerDb(
        $container->get(PDO::class),
        (int) $config->get('session.absolute_seconds', 604800),
        (int) $config->get('session.idle_seconds', 28800)
    )
);
$container->set(Session::class, new Session((int) $config->get('session.absolute_seconds', 604800)));
if (PHP_SAPI !== 'cli') {
    session_set_save_handler($container->get(\Tolkora\Core\SessionHandlerDb::class), true);
} $container->get(Session::class)->start();
SecurityHeaders::apply();

if (defined('TOLKORA_BOOTSTRAP_ONLY') && TOLKORA_BOOTSTRAP_ONLY === true) {
    return;
}

if (PHP_SAPI === 'cli') {
    return;
}

$requestId = bin2hex(random_bytes(16));
try {
    $request = Request::capture();
} catch (\Tolkora\Exceptions\Http $exception) {
    Response::error($exception->errorCode, $exception->getMessage(), $requestId, $exception->status, $exception->details);
}
$request = new Request(
    $request->method,
    $request->path,
    $request->headers + ['x-request-id' => $requestId],
    $request->query,
    $request->body,
    $request->userId,
    $request->cookies,
    $request->remoteAddress
);

if (in_array($request->method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
    try {
        RequestSecurity::assertOrigin($request, $config);
        RequestSecurity::assertCsrf($request, $container->get(Session::class));
    } catch (\Tolkora\Exceptions\Http $exception) {
        Response::error($exception->errorCode, $exception->getMessage(), $requestId, $exception->status);
    }
}

try {
    $container->get(RateLimit::class)->enforce($request, $container->get(Session::class)->userId());
    $router = new Router();
    require dirname(__DIR__) . '/routes/api.php';
    $router->dispatch($request);
} catch (\Tolkora\Exceptions\Http $exception) {
    Response::error($exception->errorCode, $exception->getMessage(), $requestId, $exception->status, $exception->details);
} catch (\Throwable $exception) {
    error_log($exception->getMessage());
    Response::error('INTERNAL_ERROR', 'An internal error occurred', $requestId, 500);
}
