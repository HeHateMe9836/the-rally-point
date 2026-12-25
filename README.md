# The Rally Point

Static Hell Let Loose community hub. Approved platoons live in `platoons.js`.

## How a new platoon is announced

A listing submitted on the site goes to a private Discord channel for review. Approving it means adding the platoon to `window.RALLY_PLATOONS` in `platoons.js` and deploying that commit to production.

The production build runs `scripts/announce-new-platoons.js`. It compares the current list with `platoons.js` from the previous production deployment (`VERCEL_GIT_PREVIOUS_SHA`, from git history when the clone has it, otherwise from GitHub) and posts one embed per new platoon to #general. The message is sent as Rally Point, names the platoon, includes its pitch and region or platform, links to https://www.hllrallypoint.com/platoons.html, and ends with a Join the Rally Point line. Mentions are turned off, so it does not ping @everyone.

Preview deployments do not post. The script still lets the deploy succeed when `DISCORD_ANNOUNCE_WEBHOOK_URL` is unset, when there is no previous deployment, or when the previous file cannot be read. More than five new platoons in one deploy are not posted, so a first import cannot flood the channel.

`DISCORD_WEBHOOK_URL` and `DISCORD_SPONSOR_WEBHOOK_URL` stay on the private form routes and are not used for this post. `vercel.json` keeps the existing static site, runs the script as the build, and sets an ignore command that always continues the build. Vercel only provides the previous deployment SHA when an ignore command is set.

## Stage 2

Optional free Neon Postgres and Discord sign-in for platoon HQ rosters, announcements, comments, and reactions. Setup is in `STAGE2_SETUP.md`. Until those environment variables are set, the public pages stay the same and Stage 2 widgets stay hidden.

## Tests

```bash
node --test
```
