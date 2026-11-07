# Development and deployment notes

The project is intentionally same-origin: Apache serves `frontend/` and aliases `/api` to `backend/public/`. Configure secrets in `backend/.env`; never commit it. The complete requirements are in [BRIEF.md](BRIEF.md).
