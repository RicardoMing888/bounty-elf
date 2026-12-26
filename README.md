# 🎄 Bounty Elf — Fly.io Hack-mas 2026 entry (skeleton)

A personal agent that watches your bounty / hackathon / giveaway deadlines,
ranks what to do today **with reasons**, files a daily brief to **Box**, and
reads your top 3 aloud via **Deepgram** — all while wearing a gloriously
ugly Christmas sweater (Ugliest Sweater Award, we're coming for you).

- **Theme choice:** Bounty Elf (real daily use: deadline triage) as the
  product; the ugly-sweater skin is the presentation layer, so one build
  competes for Grand Prize / Box partner prize *and* Ugliest Sweater.
- **Stack:** zero-dependency Node ≥18 (`node:http`, built-in `fetch` /
  `FormData`, `node --test`). No `npm install`, nothing to break on a Sprite.
- **Agent logic:** deterministic and explainable — urgency, prize at stake
  (log-scaled), effort/feasibility, and human-only "hard stops" are scored
  in `lib/elf.js`, and every ranking carries its reasons.

## Status (honest, as of 2026-12-25)

| Piece | State |
|---|---|
| Local app + API + UI | ✅ built, `npm test` 13/13, `bash scripts/demo.sh` runs end to end |
| Box / Deepgram connector clients | ⚠️ code + unit tests with fake fetch; **not yet tested against a real Sprite / Box / Deepgram account** |
| Fly.io account / Sprite deployment | ❌ not registered, not deployed (hard stop: needs the account owner) |
| Public post + submission | ❌ not posted, not submitted (hard stop: public post as the user) |
| UI visual check in a real browser | ⚠️ HTML served and asserted in tests; not yet eyeballed in a browser |

> ⚠️ **Hack-mas timing rule:** the project must be *built during Hack-mas*
> (2026-12-26 → 2027-01-01, submissions before midnight PST Jan 1).
> This skeleton was prepared locally on 2026-12-25 as scaffolding.
> The actual entry should be created/built on the Sprite inside the
> contest window (clone or rewrite there, commit with in-window
> timestamps) so the submission honestly satisfies "built during Hack-mas".

## Run locally

```bash
node server.js          # or: npm start   → http://localhost:8080
npm test                # 13 tests, zero dependencies
bash scripts/demo.sh    # scripted end-to-end demo on a scratch data file
```

Without connector env vars the app runs in clearly-labelled **mock mode**
(UI badges say `MOCK (local)`; API responses carry `"mock": true`).
Nothing is faked as live. Tasks persist to `data/tasks.json`
(override with `DATA_FILE`); first run seeds relative deadlines so the
demo always shows an overdue item, a tonight item, and a this-week item.

Quick-add examples (UI or `POST /api/tasks/quick`):

```
Submit Hack-mas entry by 2027-01-01 prize $2500 effort 2h
Post demo tomorrow $1000 1h
交作品 2027-01-01 奖金2500 用时3小时
```

API: `GET /api/health` · `GET /api/plan` · `GET|POST /api/tasks` ·
`POST /api/tasks/quick` · `POST /api/tasks/:id/done` ·
`DELETE /api/tasks/:id` · `GET /api/brief.md` ·
`POST /api/box/sync` · `POST /api/deepgram/speak` · `GET /api/connectors`

## Deploy to a Sprite + connect Box / Deepgram

Official references (checked 2026-12-25):
[Hack-mas](https://fly.io/hackmas/) ·
[Sprites quickstart](https://docs.fly.io/sprites/quickstart) ·
[Connectors](https://docs.fly.io/sprites/concepts/connectors)

### How connectors keep keys off the Sprite

The credential is stored encrypted in your Fly.io organization. The Sprite
calls a **gateway URL** and sends **no `Authorization` header**; the gateway
identifies the calling Sprite, checks the access policy (deny-by-default),
attaches the stored credential, and forwards to the provider. So this app
only ever holds `BOX_GATEWAY_URL` / `DEEPGRAM_GATEWAY_URL` (a URL +
connection id) — **never paste a Box or Deepgram API key into the Sprite,
its env, or this repo.**

Gateway base shape:
`http://sprite.internal/v1/gateway/<provider>/<connection_id>` (Sprites 2) or
`https://api.sprites.dev/v1/gateway/<provider>/<connection_id>` (Sprites 1).
Copy the exact base from the connector's dashboard page.

### Steps (⚠️ untested end-to-end — no Fly.io account yet)

1. **Register / sign in to Fly.io** (account owner does this; Hack-mas
   compute is on Fly's Free plan per the official page — verify current
   terms before relying on it, and watch for any card prompt = hard stop).
2. **Create a Sprite** (flyctl ≥ v0.5.34 for Sprites 2):
   ```bash
   fly version
   fly sprites create -o <your-org> bounty-elf
   ```
3. **Add the Box connector** in the Fly.io dashboard: open your
   organization → **Connectors** → **Add connection** → **Box**, complete
   its auth flow there (credential stays in Fly.io), then **grant access**
   to the `bounty-elf` Sprite (name prefix or label; a new connector
   refuses every Sprite until granted). Copy its gateway base URL.
   Optionally repeat for **Deepgram**. Use the dashboard's Gateway
   Playground / Test button to prove the policy works before wiring code.
   - If Box/Deepgram aren't in the connector catalog at build time, fall
     back to a **Custom API connector** (base URL + token + auth style in
     the dashboard) — same gateway pattern, still no key on the Sprite.
4. **Put the code on the Sprite** (inside the contest window — see timing
   note above): clone the repo or copy files in, then `node --test` there.
5. **Run it as a service on port 8080** (the Sprite URL routes there).
   Inside the Sprite, first check the exact CLI shape for your Sprites
   version (`sprite-env services create --help` on Sprites 1 /
   `sprite-env service --help` on Sprites 2), then e.g.:
   ```bash
   sprite-env services create bounty-elf \
     --cmd "$(which node)" \
     --args "server.js" \
     --dir "/home/sprite/bounty-elf" \
     --http-port 8080 \
     --env "PORT=8080,BOX_GATEWAY_URL=<paste gateway base>,DEEPGRAM_GATEWAY_URL=<paste gateway base>"
   ```
   (`--env` is comma-separated; gateway URLs contain no commas. These are
   URLs, not keys.) Verify with `sprite-env services list` and
   `curl localhost:8080/api/health` — connector modes should read
   `gateway`, not `mock`.
6. **Prove the connector live:** open the Sprite URL, click
   “📦 File daily brief to Box”, then confirm the brief file actually
   appears in Box. The upload uses `POST <gateway>/upload/files/content`
   (multipart, `attributes` before `file` — per Fly.io community report
   on the Box connector); a 409 name conflict uploads a new version via
   `upload/files/{id}/content`. If the live route differs, override with
   `BOX_UPLOAD_PATH` / `BOX_VERSION_PATH` / `BOX_FOLDER_ID` env vars.
   Deepgram TTS path defaults to `v1/speak?model=aura-2-thalia-en`,
   override with `DEEPGRAM_SPEAK_PATH`. **Both routes are untested live.**
7. **Make the demo public only when ready:** Sprite URLs are private by
   default. Public access is a deliberate step (per-service URL settings);
   remember every write endpoint then becomes internet-facing — for the
   contest demo, seed data only, no personal deadlines.

### Remaining hard stops (need the user)

- Fly.io registration / any card or payment prompt.
- Box / Deepgram account auth in the connector dashboard.
- Public post on X/Bluesky/LinkedIn/Reddit tagging @flydotio (draft in
  `SUBMISSION.md`), and the final submission (code link + demo + blurb).

## Layout

```
server.js            zero-dep HTTP server + API
lib/elf.js           scoring, daily plan, quick-add parser, brief, spoken summary
lib/connectors.js    Box + Deepgram via Sprites gateway (mock when unconfigured)
lib/store.js         JSON-file persistence + relative-deadline seed
public/index.html    ugly-sweater UI (single file, no build step)
test/                node --test suite (13 tests)
scripts/demo.sh      scripted local demo
DEMO.md              60–90s demo video script
SUBMISSION.md        X post draft, 2-sentence blurb, submission checklist
```
