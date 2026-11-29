"""Fake Gemini generateContent endpoint, to test /chat without spending API quota.

usage: python mock_gemini.py <port> [delay_seconds] [model:behaviour,...] [call_log_file]

behaviour: 429day (quota per day), 429 (per minute), 503 (overloaded), empty (empty answer), ok (default)
Example: python mock_gemini.py 9099 0.2 gemini-3.5-flash-lite:429day,gemini-3.1-flash-lite:503 calls.log
"""
import json, re, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1])
DELAY = float(sys.argv[2]) if len(sys.argv) > 2 else 1.5
BEHAVIOUR = dict(p.split(':', 1) for p in sys.argv[3].split(',') if ':' in p) if len(sys.argv) > 3 else {}
LOG = sys.argv[4] if len(sys.argv) > 4 else None


class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def _send(self, status, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        n = int(self.headers.get('Content-Length', 0))
        raw = self.rfile.read(n).decode('utf-8', 'replace')
        m = re.search(r'/models/([^:/]+):generateContent', self.path)
        model = m.group(1) if m else '?'
        kind = 'correction' if 'JSON' in raw else 'chat'
        if LOG:
            with open(LOG, 'a') as f:
                f.write(f'{model} {kind}\n')
        time.sleep(DELAY)
        b = BEHAVIOUR.get(model, 'ok')
        if b == '429day':
            return self._send(429, {'error': {'code': 429, 'status': 'RESOURCE_EXHAUSTED',
                                              'details': [{'violations': [{'quotaId': 'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}]}]}})
        if b == '429':
            return self._send(429, {'error': {'code': 429, 'status': 'RESOURCE_EXHAUSTED', 'message': 'rate'}})
        if b == '503':
            return self._send(503, {'error': {'code': 503, 'message': 'This model is currently experiencing high demand.'}})
        text = '' if b == 'empty' else ('null' if kind == 'correction' else f'Nice! (answered by {model})')
        self._send(200, {'candidates': [{'content': {'parts': [{'text': text}]}}]})

    def log_message(self, *a):
        pass


ThreadingHTTPServer.request_queue_size = 512
ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
