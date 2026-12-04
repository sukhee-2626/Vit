# 90-second demo script

The goal is to show the one thing that makes RaidLedger different: **the run survives a kill mid-raid and finishes
without repeating a finished raid or spending a gem.** Keep the recording under 90 seconds and show evidence, not
slides.

## Before recording

```bash
npm ci
npm run demo:fresh     # terminal 1: clean data + game (:4010) + API (:4000) + worker
npm run dev:web        # terminal 2: Studio at http://localhost:5173
```

- Close other tabs and notifications. Use a 1280x720 or larger window.
- Have `npm run judge` ready in a third terminal as the headless fallback.
- Do not edit the template during the demo; show the bundled one.

## The 90 seconds

| Time | Screen | Say / do |
|---|---|---|
| 0:00–0:10 | README or Studio | "RaidLedger is an n8n-style raid engine whose real feature is recovery. If the server dies mid-raid, the run resumes without repeating a raid or spending a gem." |
| 0:10–0:25 | Build page | Load **Dead-Base Farmer x10**. Point at the loop and the guardrails: zero-gem lock, screen assertion, max raids. Press **Lock & Queue**. |
| 0:25–0:45 | Lab page | Press **Full outage drill** (or **Kill server**). "The server is killed during raid 4. The guardian restarts it; the new worker reclaims the lease at epoch + 1." |
| 0:45–1:05 | Run page | Open the run. Show raids 1–3 reused, raid 4 reconciled from the game ledger, and the recovery report. "No redeploy, no duplicate tap, zero gems." |
| 1:05–1:20 | Run page / terminal | Show **8/8 invariants** and the final `10/10` raids. Optionally show `npm run judge` printing `8/8 invariants pass`. |
| 1:20–1:30 | README proof section | "331 tests, CI green, CodeQL green, and the same drill runs headless with `npm run judge`." |

## Headless fallback

If the browser or network misbehaves, record this instead — it is the same proof and takes about 60 seconds:

```bash
npm run judge
```

Expected tail:

```text
PASS  CHAOS       JUDGE_FULL fired at raid 4 deploy
PASS  L2_SERVER   server restarted (boot count +1)
PASS  L1_RECLAIM  new worker reclaimed the lease at epoch+1
PASS  REUSE       raids 1..3 reused, not re-run
PASS  L4_BREAKER  breaker OPEN -> CLOSED with 0 taps while offline
PASS  L5_POPUP    CONNECTION_LOST popup handled by the FSM
PASS  RECONCILE   deploy intent reconciled APPLIED from the LEDGER (no re-deploy)
PASS  I1_RAIDS_ONCE ... I8_NO_TAP_WHILE_OPEN
8/8 invariants pass
judge: run COMPLETED; exit 0
```

## Do not claim

- Do not say it connects to the real game, a real account, or a real device. The bundled game is a deterministic
  testbed; the adapter contract is real, the game is not.
- Do not show a hosted URL unless you have actually deployed it and the URL is live. The Render blueprint is a
  deployment path, not a demo recording.
- Do not call the mock "production". State that it is a reproducible testbed.

## Troubleshooting

- Ports 4000/4010 busy: stop the old stack, then rerun `npm run demo:fresh`.
- Blank Studio: confirm `npm run dev:web` is on `http://localhost:5173` and the API is on `:4000`.
- A run stuck in `WAITING`: the Lab's **Network down** fault has a timer; use **Full outage drill** for the demo.
- If the demo UI fails entirely, use the headless fallback above; it exercises the same recovery path.
