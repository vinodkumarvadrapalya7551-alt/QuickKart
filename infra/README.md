# Local and production infrastructure

## Local development

`compose.yaml` starts PostgreSQL and password-protected Redis bound only to `127.0.0.1`. The passwords in that file are public local-development placeholders, not deployment secrets. Docker Desktop is required; it was not available in the authoring environment, so containers could not be started here.

Run the app from the repository root using the steps in `apps/web/README.md`. Local HTTP is only for loopback development.

## Production baseline

- Put a CDN/WAF/DDoS provider in front of the app; allow origin traffic only from that provider.
- Terminate TLS at the trusted edge and enforce HTTPS/HSTS. Do not expose PostgreSQL or Redis publicly.
- Put secrets in a managed secrets store and rotate them; do not put credentials in the client bundle or repository.
- Apply authorization, schema validation, rate limits, CORS allow-lists, audit logging, and abuse controls at the API boundary.
- Use managed PostgreSQL with encryption-at-rest, point-in-time recovery, tested backups, and least-privilege app credentials.
- Use private Redis with authentication/TLS, eviction policy review, and monitored capacity.
- Store product images in private object storage and serve short-lived signed URLs.
- Keep Razorpay, OTP, email/SMS, maps, and LLM API calls server-to-server. Verify signed payment webhooks before changing order state.
- Add centralized logs/metrics/traces, alerting, dependency scanning, incident response, and periodic restore/security exercises before launch.

Cloud-specific WAF, network, key-management, and deployment resources intentionally remain unprovisioned until a cloud account and target are selected.