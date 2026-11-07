<?php

declare(strict_types=1);

$options = getopt('', [
    'url::',
    'requests::',
    'concurrency::',
    'timeout::',
]);

$baseUrl = rtrim((string) ($options['url'] ?? getenv('LOAD_BASE_URL') ?: 'http://127.0.0.1:8080'), '/');
$requests = max(1, (int) ($options['requests'] ?? 300));
$concurrency = max(1, min($requests, (int) ($options['concurrency'] ?? 20)));
$timeout = max(1, (int) ($options['timeout'] ?? 10));

if (!function_exists('curl_multi_init')) {
    fwrite(STDERR, "The PHP cURL extension is required for the fallback load test.\n");
    exit(2);
}

$paths = [
    '/api/v1/health' => 3,
    '/api/v1/health/ready' => 2,
    '/api/v1/csrf' => 1,
];
$pathList = [];
foreach ($paths as $path => $weight) {
    for ($i = 0; $i < $weight; $i++) {
        $pathList[] = $path;
    }
}

$multi = curl_multi_init();
$handles = [];
$results = [];
$next = 0;

$startRequest = static function (string $url) use ($multi, &$handles, $timeout): void {
    $handle = curl_init($url);
    curl_setopt_array($handle, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => $timeout,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
    ]);
    $handles[spl_object_id($handle)] = [
        'handle' => $handle,
        'started' => hrtime(true),
        'url' => $url,
    ];
    curl_multi_add_handle($multi, $handle);
};

while ($next < $requests || $handles !== []) {
    while ($next < $requests && count($handles) < $concurrency) {
        $path = $pathList[$next % count($pathList)];
        $startRequest($baseUrl . $path);
        $next++;
    }

    do {
        $status = curl_multi_exec($multi, $running);
    } while ($status === CURLM_CALL_MULTI_PERFORM);

    if ($status !== CURLM_OK) {
        fwrite(STDERR, "curl_multi_exec failed with code {$status}\n");
        break;
    }

    while ($info = curl_multi_info_read($multi)) {
        $handle = $info['handle'];
        $key = spl_object_id($handle);
        $metadata = $handles[$key];
        $results[] = [
            'url' => $metadata['url'],
            'status' => (int) curl_getinfo($handle, CURLINFO_HTTP_CODE),
            'seconds' => (hrtime(true) - $metadata['started']) / 1_000_000_000,
            'error' => curl_error($handle),
        ];
        curl_multi_remove_handle($multi, $handle);
        curl_close($handle);
        unset($handles[$key]);
    }

    if ($handles !== []) {
        curl_multi_select($multi, 1.0);
    }
}

curl_multi_close($multi);

$latencies = array_column($results, 'seconds');
sort($latencies);
$completed = count($results);
$errors = count(array_filter(
    $results,
    static fn (array $result): bool => $result['status'] < 200
        || $result['status'] >= 400
        || $result['error'] !== ''
));
$percentile = static function (array $values, float $percentile): float {
    if ($values === []) {
        return 0.0;
    }
    $index = (int) ceil(($percentile / 100) * count($values)) - 1;
    return $values[max(0, min($index, count($values) - 1))];
};
$p95 = $percentile($latencies, 95) * 1000;
$errorRate = $completed > 0 ? ($errors / $completed) * 100 : 100.0;
$cpuCount = (int) (getenv('NUMBER_OF_PROCESSORS') ?: 0);
if ($cpuCount < 1 && is_file('/proc/cpuinfo')) {
    $cpuCount = substr_count((string) file_get_contents('/proc/cpuinfo'), "\nprocessor");
}

printf("Tolkora mixed traffic load test\n");
printf("URL: %s\nRequests: %d completed / %d requested, concurrency: %d\n", $baseUrl, $completed, $requests, $concurrency);
printf("p95 latency: %.2f ms\nError rate: %.2f%% (%d errors)\n", $p95, $errorRate, $errors);
printf("Hardware: %s; PHP %s; CPU cores: %s; peak PHP memory: %.2f MiB\n", php_uname(), PHP_VERSION, $cpuCount > 0 ? (string) $cpuCount : 'unknown', memory_get_peak_usage(true) / 1048576);
printf("Measured at: %s\n", gmdate('c'));

exit($completed === $requests && $errors === 0 ? 0 : 1);
