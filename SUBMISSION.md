# Hack-mas submission kit (drafts — nothing posted/submitted yet)

Contest: Fly.io Hack-mas 2026, 2026-12-26 → 2027-01-01,
submissions before midnight PST on Jan 1. Official page: https://fly.io/hackmas/
Prizes: Grand $2,500 · Second $1,500 · Ugliest Sweater $1,000 ·
Box partner $1,500 · Pinecone AirPods Pro 3 · WorkOS M5Stack StopWatch ·
Deepgram Startup Program acceptance · top-100 stickers.

## Two-sentence submission description

Bounty Elf is a deadline-watching personal agent that lives on a Fly.io
Sprite in a gloriously ugly sweater, ranking your bounty and hackathon
deadlines by urgency, prize at stake, and effort — with reasons for every
call. It files a daily brief to Box through a Sprites connector (the Box
key never enters the Sprite) and can read your top 3 aloud via Deepgram.

## X post draft (≤280 chars — recount after inserting the real link)

> 🧝 Bounty Elf lives on a @flydotio Sprite in a gloriously ugly sweater. It watches my bounty deadlines, ranks today's top 3 with reasons, files the daily brief to Box through a Sprites connector (no key on the Sprite), and reads it aloud. Demo: <demo-link> #Hackmas

- Length with the `<demo-link>` placeholder: 264 characters.
- X counts every URL as 23 characters, so with a real link the effective
  length is ≈276 — still under 280, but recount in the composer.
- Attach the demo video (official page: video demos earn "bonus points"
  in spirit). Replace `<demo-link>` with the Sprite demo URL or repo link.
- ⚠️ Do not post until the demo link actually works and the Box filing
  shown is live, not mock. Public post = hard stop, needs user approval.

## Submission checklist

- [ ] Fly.io account registered (user; watch for card prompt = hard stop)
- [ ] Sprite created; entry built on the Sprite **inside** 2026-12-26 → 2027-01-01
- [ ] Box connector added in dashboard + access granted to the Sprite
- [ ] (Optional) Deepgram connector added + granted
- [ ] App running as a service on port 8080; `/api/health` shows gateway mode
- [ ] Live Box upload verified in Box itself (file visible), not just API 200
- [ ] Code pushed to a public repo (code link for submission)
- [ ] Demo video recorded per `DEMO.md`; demo URL public and working
- [ ] X/Bluesky/LinkedIn/Reddit post published tagging @flydotio (user approval)
- [ ] Submission sent before midnight PST 2027-01-01: code link + demo + 2-sentence blurb
- [ ] One entry only (official rule); project follows Fly.io terms

## Approval log
- 2026-12-25 07:39 CST: user approved public posting for this entry by voice ("发吧").
  Approval covers posting the demo post tagging @flydotio once the demo link is live.
  It does NOT cover payment/card/KYC/wallet — those remain hard stops.
- Local verification 2026-12-25: `npm test` 13/13 pass; `bash scripts/demo.sh` end-to-end OK (mock connectors, clearly labelled).
- Next: Fly.io account registration (browser, watch for card prompt = hard stop), then build/deploy on Sprite inside contest window (starts 2026-12-26 PST = 2026-12-26 16:00 CST), add Box connector, verify live upload, publish repo + demo, post, submit before 2027-01-02 16:00 CST.
