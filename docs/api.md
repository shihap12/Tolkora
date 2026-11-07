# API

All endpoints are under `/api/v1` and return a stable JSON envelope:

```json
{"ok":true,"data":{},"meta":{"request_id":"..."}}
```

Errors use `{"ok":false,"error":{"code":"...","message":"..."},"meta":{"request_id":"..."}}`.

The endpoint contract is maintained in [openapi.yaml](openapi.yaml). State-changing requests require a valid session, `X-CSRF-Token`, and a same-origin `Origin`/`Host` check unless explicitly documented otherwise.
