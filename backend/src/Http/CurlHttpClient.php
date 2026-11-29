<?php

declare(strict_types=1);

namespace Tolkora\Http;

final class CurlHttpClient implements HttpClient, ConcurrentHttpClient
{
    public function postJson(string $url, array $headers, array $body): array
    {
        return $this->request('POST', $url, $headers, $body);
    }

    public function getJson(string $url, array $headers = []): array
    {
        return $this->request('GET', $url, $headers, null);
    }

    public function postJsonMany(array $requests): array
    {
        $multi = curl_multi_init();
        $handles = [];
        foreach ($requests as $i => $req) {
            $ch = curl_init($req['url']);
            if ($ch === false) {
                $handles[$i] = null;
                continue;
            }
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_TIMEOUT => 15,
                CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json'], $req['headers']),
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => json_encode($req['body'], JSON_THROW_ON_ERROR),
            ]);
            curl_multi_add_handle($multi, $ch);
            $handles[$i] = $ch;
        }
        do {
            $status = curl_multi_exec($multi, $running);
            if ($running > 0) {
                curl_multi_select($multi, 1.0);
            }
        } while ($running > 0 && $status === CURLM_OK);

        $results = [];
        foreach ($handles as $i => $ch) {
            if ($ch === null) {
                $results[$i] = new \RuntimeException('HTTP client unavailable');
                continue;
            }
            $raw = curl_multi_getcontent($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $err = curl_error($ch);
            curl_multi_remove_handle($multi, $ch);
            curl_close($ch);
            if (!is_string($raw) || $raw === '' && $err !== '') {
                $results[$i] = new HttpStatusException(0, '', 'HTTP request failed: ' . $err);
            } elseif ($code < 200 || $code >= 300) {
                $results[$i] = new HttpStatusException($code, $raw);
            } else {
                $decoded = json_decode($raw, true);
                $results[$i] = is_array($decoded) ? $decoded : new \RuntimeException('Invalid JSON response');
            }
        }
        curl_multi_close($multi);
        ksort($results);
        return array_values($results);
    }

    private function request(string $method, string $url, array $headers, ?array $body): array
    {
        $ch = curl_init($url);
        if ($ch === false) {
            throw new \RuntimeException('HTTP client unavailable');
        }

        $opts = [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT        => 15,
            CURLOPT_HTTPHEADER     => array_merge(['Content-Type: application/json'], $headers),
        ];

        if ($method === 'POST') {
            $opts[CURLOPT_POST]       = true;
            $opts[CURLOPT_POSTFIELDS] = json_encode($body ?? [], JSON_THROW_ON_ERROR);
        }

        curl_setopt_array($ch, $opts);

        $raw    = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $err    = curl_error($ch);
        curl_close($ch);

        if ($raw === false) {
            throw new HttpStatusException(0, '', 'HTTP request failed: ' . $err);
        }
        if ($status < 200 || $status >= 300) {
            throw new HttpStatusException($status, (string) $raw);
        }

        $decoded = json_decode((string) $raw, true);
        if (!is_array($decoded)) {
            throw new \RuntimeException('Invalid JSON response from ' . $url);
        }

        return $decoded;
    }
}
