# Lichtstad on Cloudflare

The Worker serves the production game and accepts same-origin multiplayer connections at `/lichtstad-presence`. A single SQLite-backed Durable Object runs the existing in-memory room protocol. The shared lobby supports up to 180 connected players, six per room. It stores no player data in SQLite. Rooms can reset on deployment. The game saves progress separately for each browser and site address.

## Deploy from main

Use Node 22.22 or later. Run `npm ci`, `npm run typecheck`, then `npm run build` from the repository root. Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the deployment environment. Use a token scoped to Workers Scripts Edit for the intended account. Never place credentials in the Vite frontend or in git.

Run `node cloudflare/deploy.mjs` to publish the build as the Worker named `lichtstad` on the account’s workers.dev subdomain. The script uses Cloudflare’s direct asset upload API. It registers every file in `dist` and uploads only the missing content. The first deployment creates the SQLite-backed Lobby namespace. Later deployments preserve it.

## Deploy by itself on every push

In the Cloudflare dashboard open **Workers & Pages → lichtstad → Settings → Builds → Connect** and choose this repository. Then every push to `main` is built and published.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | `npm run typecheck && npm run build` |
| Deploy command | `node cloudflare/deploy.mjs` |
| Builds for preview branches | off, they would publish to the live Worker |
| API token | the one Cloudflare offers to create |

`.node-version` picks the Node version. Room players are disconnected for a moment at each deployment and join again by themselves.

## Bug reports

`REPORTS` in `metadata.json` is a KV namespace. `REPORT_LIMIT` allows four reports a minute from one address, and a day takes 200 at most. The entry `admin` in that namespace holds the SHA-256 of the key for `/reports`. To change the key, write the hash of a new random one there.

## Verify

Run `LICHTSTAD_CHECK_IDLE=1 node tools/check-friends.mjs https://lichtstad.<account-subdomain>.workers.dev` using the real public URL. Use two different nicknames and the same new room code in **Character & friends**. The room code is shared between players and does not provide account authentication. Use an unpredictable code and share it only with invited friends.
