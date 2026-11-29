<?php
declare(strict_types=1);
define('TOLKORA_BOOTSTRAP_ONLY', true);
chdir(dirname(__DIR__, 2));
require dirname(__DIR__, 2) . '/bootstrap/app.php';
$pdo = $container->get(PDO::class);

$public = \Tolkora\Core\Ulid::generate();
$pdo->prepare('INSERT INTO users(public_id,google_sub,email,name) VALUES(?,?,?,?)')
    ->execute([$public, 'e2e-test-' . bin2hex(random_bytes(6)), 'e2e-test@example.test', 'E2E Test']);
$uid = (int) $pdo->lastInsertId();
$firstConv = null;
for ($c = 0; $c < 5; $c++) {
    $cp = \Tolkora\Core\Ulid::generate();
    $pdo->prepare('INSERT INTO conversations(public_id,user_id,title,mode) VALUES(?,?,?,?)')->execute([$cp, $uid, "Load test $c", 'free']);
    $cid = (int) $pdo->lastInsertId();
    $firstConv ??= $cp;
    $ins = $pdo->prepare('INSERT INTO messages(public_id,conversation_id,role,source,content) VALUES(?,?,?,?,?)');
    for ($m = 0; $m < 40; $m++) {
        $ins->execute([\Tolkora\Core\Ulid::generate(), $cid, $m % 2 ? 'assistant' : 'user', 'text', 'Sample message number ' . $m . ' for the load test conversation.']);
    }
}
$sid = bin2hex(random_bytes(16));
$now = time();
$data = 'user_id|' . serialize($public) . 'last_activity|' . serialize($now) . 'captcha_verified_at|' . serialize($now);
$pdo->prepare('INSERT INTO sessions(id,data,last_activity,expires_at) VALUES(?,?,?,?)')->execute([$sid, $data, $now, $now + 7200]);
echo json_encode(['sid' => $sid, 'user' => $public, 'conv' => $firstConv]);
