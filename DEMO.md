# Bounty Elf — demo script (60–90 seconds)

Goal: prove in one take that (1) it's a real agent with opinions,
(2) it runs on a Sprite, (3) it uses a Sprites connector with no key
on the Sprite, (4) the sweater is gloriously ugly.

## Before recording

- [ ] Sprite running the app, Box connector granted, `/api/health`
      shows `"box": {"mode": "gateway"}` (not mock).
- [ ] Seed data only on screen — no personal deadlines.
- [ ] Box folder open in a second tab, brief file not yet present
      (or delete yesterday's so the upload is visible).
- [ ] Terminal ready inside the Sprite for the "no keys" shot.

## Shot list

1. **Hook (0–8s)** — Full-screen ugly sweater UI, blinking lights.
   Say: "This is Bounty Elf. It lives on a Fly.io Sprite, wears the
   ugliest sweater I could code, and it has opinions about my deadlines."
2. **The verdict (8–25s)** — Point at the verdict banner + top 3.
   Say: "It ranks every bounty by urgency, prize at stake, and effort —
   and shows its reasons. This one's overdue, so the elf says rescue
   mode: submit something imperfect today."
3. **Quick-add (25–40s)** — Type live:
   `Submit Hack-mas entry by 2027-01-01 prize $2500 effort 2h`
   Say: "One line in, parsed deadline, prize and effort — re-ranked instantly."
4. **Connector moment (40–60s)** — Click **📦 File daily brief to Box**,
   switch to the Box tab, refresh, open the brief file.
   Say: "The daily brief just landed in Box through a Sprites connector.
   The Box key never entered the Sprite — the gateway attaches it."
   Then terminal shot: `env | grep -i -E 'box|deepgram'` showing only
   gateway URLs, no keys. (Check the output before recording — never
   show a real credential on camera.)
5. **Voice (60–75s, if Deepgram connector is live)** — Click
   **🔊 Elf, read my top 3**, let Aura speak over the sweater.
   If Deepgram isn't wired, skip this shot rather than faking it;
   the browser-speech fallback is labelled mock in the UI.
6. **Close (75–90s)** — Back to the sweater, lights blinking.
   Say: "Bounty Elf: deadline triage, Box filing, zero keys on the box,
   maximum tinsel. Built on Sprites for Hack-mas."

## Fallback if live Box upload fails on camera day

Record the local mock flow but say so on camera ("mock mode locally;
live filing runs through the connector on the Sprite") and show the
Gateway Playground test instead. Never present mock output as live.
