# Hello Worlds / ConnectLife
Use fpltraining/ATLAS-Hoc, base branch codex-dev. Open a pull request targeting codex-dev for review. Merging into codex-dev is a production release once Workers Builds is connected. Do not merge without approval.
The live game is game/index.html. The Cloudflare Worker is worker/index.js with D1 and StreetRoom in wrangler.jsonc. Keep credentials out of source. Do not migrate production data during a build.
Run node tools/test/run.mjs and node tools/check-teacher-en.cjs for lesson changes. For a clean cloud checkout run node tools/cloud-build.mjs to package the tracked assets. Do not edit dist-connectlife or rely on laptop scratch files. Commit required assets with their references. Use npx --yes wrangler@4.170.0 deploy --dry-run to validate a package.
Workers Builds is connected to codex-dev. Check the build log on the Deployments tab of connectlife-town-cf after each release.
