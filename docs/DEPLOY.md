# Deploying the live demo

RaidLedger ships a Render blueprint (`render.yaml`). The free plan is enough for a demo, but its filesystem is
ephemeral: every boot starts from a clean demo database.

## One-click Render deploy

1. Open **https://render.com/deploy?repo=https://github.com/sukhee-2626/raidledger-submission**
2. Sign in to Render and approve the blueprint.
3. Wait for the build (`npm ci --include=dev && npm run build`) and the health check (`/api/system`).
4. Copy the public service URL (for example `https://raidledger-xxxx.onrender.com`).

The blueprint already sets `DEMO_CONTROLS=public`, which lets visitors use the Lab's kill/reset/chaos controls. The
API still rate-limits destructive routes.

## Verify the deployment

```bash
curl https://<your-service>.onrender.com/api/system
curl https://<your-service>.onrender.com/api/health
```

Then open the Studio URL, load **Dead-Base Farmer x10**, and press **Lock & Queue**. The hosted demo uses
`DEMO_PACE=fast`; a full run takes about a minute.

## Manual deployment (any Node host)

Requirements: Node 22.13+, a writable data directory, and one public port.

```bash
npm ci --include=dev
npm run build
PORT=8080 npm start
```

`npm start` resets the demo database, starts the guardian (game + API + worker), and serves the built Studio and
`/api` proxy on `PORT`. Set `DATA_DIR` to a persistent disk if you want runs to survive restarts. Set
`DEMO_CONTROLS=` (empty) to make the public proxy refuse kill/reset/chaos routes.

## After deploying

Add the live URL to the README's Quickstart so judges can open it directly:

```markdown
**Live demo:** https://<your-service>.onrender.com
```

Do not add a URL that is not live. A missing live link is a documented limitation; a dead link is a broken claim.
