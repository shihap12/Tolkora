<?php
declare(strict_types=1);
define('TOLKORA_BOOTSTRAP_ONLY', true);
chdir(dirname(__DIR__, 2));
require dirname(__DIR__, 2) . '/bootstrap/app.php';
$pdo = $container->get(PDO::class);
$action = $argv[1] ?? 'setup';

if ($action === 'setup') {
    $public = \Tolkora\Core\Ulid::generate();
    $pdo->prepare('INSERT INTO users(public_id,google_sub,email,name) VALUES(?,?,?,?)')
        ->execute([$public, 'e2e-test-' . bin2hex(random_bytes(6)), 'e2e-test@example.test', 'E2E Test']);
    $sid = bin2hex(random_bytes(16));
    $now = time();
    $data = 'user_id|' . serialize($public) . 'last_activity|' . serialize($now) . 'captcha_verified_at|' . serialize($now);
    $pdo->prepare('INSERT INTO sessions(id,data,last_activity,expires_at) VALUES(?,?,?,?)')->execute([$sid, $data, $now, $now + 3600]);
    echo json_encode(['sid' => $sid, 'user' => $public]);
    exit;
}
if ($action === 'cleanup') {
    $public = $argv[2];
    $uid = (int) $pdo->query("SELECT id FROM users WHERE public_id=" . $pdo->quote($public))->fetchColumn();
    if ($uid) {
        foreach (['audit_log', 'usage_ledger', 'call_sessions', 'idempotency_keys', 'mail_queue'] as $t) {
            $pdo->exec("DELETE FROM $t WHERE user_id=$uid");
        }
        $pdo->exec("DELETE FROM corrections WHERE message_id IN (SELECT m.id FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE c.user_id=$uid)");
        $pdo->exec("DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE user_id=$uid)");
        $pdo->exec("DELETE FROM conversations WHERE user_id=$uid");
        $pdo->exec("DELETE FROM users WHERE id=$uid");
    }
    $pdo->prepare('DELETE FROM sessions WHERE id=?')->execute([$argv[3]]);
    echo "cleanup done; test user rows left: " . (int) $pdo->query("SELECT COUNT(*) FROM users WHERE email='e2e-test@example.test'")->fetchColumn() . "\n";
}
