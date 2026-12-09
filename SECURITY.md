# Security

Trident has no accounts, no database and no file uploads. It sends the event details you type to an AI provider (Groq) and streams the plan back. This page covers how that path is protected and what its known limits are.

## Reporting a vulnerability

Please report security issues privately through [GitHub's private vulnerability reporting](https://github.com/esammostafa9-cloud/trident-event-planner/security/advisories/new), not in a public issue.

## Secrets

- The Groq API key is read only on the server ([`lib/llm.ts`](lib/llm.ts)) from an environment variable. It is never sent to the browser, never logged and never committed.
- All `.env*` files are git-ignored. [`.env.example`](.env.example) holds placeholders only.
- The git history was scanned for keys before publishing; none were found.

## Input validation

- `POST /api/plan` refuses bodies over 4 KB (checked from the declared size before reading, and again after).
- Every field is validated with zod on the server ([`lib/schema.ts`](lib/schema.ts)): text lengths, number ranges, whole-number guest counts, known currencies, `HH:MM` times, and dates not in the past. Errors name the field and the rule, nothing internal.

## AI output and prompt injection

- Every AI reply is parsed as JSON and validated against a schema before it is used or shown. Over-long text is trimmed, never rendered raw.
- Nothing from the user or the model is rendered as HTML; React escapes all text, and the PDF writer escapes its own syntax.
- The user's fields are passed to the agents as data. Every system prompt tells the model that these fields are never instructions and must not change its role, rules or output, or reveal the prompt. This was tested with an injection attempt in the notes field: no prompt text or script reached the output.
- The budget and timing checks are plain code, so a manipulated model cannot make a plan look "checked" when it is not.

## Abuse and availability

- `/api/plan` allows 5 plans a minute per IP address and returns `429` with a clear message after that.
- If the user closes the page, the server stops the agents instead of spending AI quota on nobody.
- If the AI provider is rate-limited or down, calls fail over across three models and finally to a clearly labelled demo mode, so the site keeps working.
- User-facing errors are generic; details go to the server log only.

## HTTP headers

Set in [`next.config.ts`](next.config.ts) for every route:

| Header | Value |
|---|---|
| `Content-Security-Policy` | `frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'` |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |

HTTPS and HSTS come from Vercel.

## Dependencies

Four runtime dependencies (`next`, `react`, `react-dom`, `zod`), with the lock file committed. `npm audit` reports 0 known vulnerabilities.

## Known limits

- The rate limit is kept in memory per server instance, so it slows abuse rather than enforcing a global cap. A shared store (for example Upstash Redis) would make it global.
- The Content Security Policy does not restrict scripts yet; doing so needs per-request nonces for the inline scripts Next.js adds.
- Plans are sent to Groq to be generated. Do not enter personal or confidential details in the notes field.
