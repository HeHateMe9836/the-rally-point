# Stage 2 setup (free Neon + Discord sign-in)

The live site stays free. Videos stay on YouTube. Stage 2 widgets stay hidden until these steps are done.

Do this on a phone or laptop. Nothing here needs a paid plan.

## 1. Free Neon Postgres

1. Open the Vercel project **the-rally-point-sldr**.
2. Go to **Storage** / **Marketplace** and add **Neon Postgres** on the free tier.
3. Connect it to this project so Vercel sets `DATABASE_URL`.
4. On your computer, from the repo folder, run:

```bash
node scripts/migrate.js
```

If `DATABASE_URL` is missing, the script stops and tells you. It does not change the live pages.

## 2. Free Discord application

1. Open [Discord Developer Applications](https://discord.com/developers/applications).
2. Click **New Application**. Name it The Rally Point.
3. Open **OAuth2**.
4. Add this Redirect URL:

`https://www.hllrallypoint.com/api/auth/callback`

5. Copy **Client ID** and **Client Secret**. Do not paste the secret into chat or commit it.

The sign-in only asks Discord for `identify` (username and avatar). It does not join servers or read messages.

## 3. Vercel environment variables

In **the-rally-point-sldr** → **Settings** → **Environment Variables**, add:

| Name | What to paste |
| --- | --- |
| `DATABASE_URL` | Filled by Neon if you connected it in step 1 |
| `DISCORD_CLIENT_ID` | Discord Client ID |
| `DISCORD_CLIENT_SECRET` | Discord Client Secret |
| `SESSION_SECRET` | A long random string you generate |
| `OWNER_DISCORD_ID` | Your numeric Discord user id |

Then **Redeploy**.

Until those values exist, `/api/auth/me` returns `configured: false` and visitors see the same pages as today.

## 4. Give a platoon leader edit access

1. Sign in on the site with the owner Discord account (`OWNER_DISCORD_ID`).
2. Open that platoon HQ page.
3. In **Assign platoon leader**, paste the leader's numeric Discord ID and tap **Grant leader**.

The leader can then add or remove live roster names and announcements for that slug only. Static `platoons.js` cards stay as they are.

To find a Discord user id: Discord Settings → Advanced → Developer Mode on, then right-click the user → Copy User ID.
