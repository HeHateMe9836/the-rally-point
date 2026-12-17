# Put The Rally Point on Google Play

Do these steps in order. The store work is easier on a computer. You can read this page on your phone.

The website stays free. Do not turn on a paid Google API, a paid map, or a paid push service. Play Console's one-time sign-up fee is the only payment in this list.

Package name, exactly: `com.hllrallypoint.app`

You cannot change that name after the first upload.

The app opens this site: `https://www.hllrallypoint.com`

Use the `www` address. `https://hllrallypoint.com` jumps over to `www`. That jump makes Android reject the link between the app and the site.

Store words and pictures are in this same `play-store` folder. Copy them from `listing.md`.

## 1. Create the Play Console account

1. On a computer, open [play.google.com/console](https://play.google.com/console).
2. Sign in with a Google account you can still open next year.
3. Pay the **US$25** registration fee. You pay it once. There is no yearly fee.
4. Use a credit or debit card in your own name. Google does not take prepaid cards. If the name on the card or on your ID does not match, Google can refuse the account and not return the $25.
5. Choose **Personal** if this is you, not a company. A company account needs a D-U-N-S number. The 12-tester wait below applies to personal accounts.
6. Finish identity verification. Google asks for a government ID. This can take a few days. You cannot publish until it is approved.

## 2. Create the app

1. In Play Console, press **Create app**.
2. App name: `The Rally Point`
3. Language: English.
4. Type: **App**. This is a community directory, not the game.
5. Price: **Free**.
6. When a box asks for the privacy policy, paste `https://www.hllrallypoint.com/privacy.html`

The privacy page has to be on the live site before Play will accept it. After the website update is merged, open that link on your phone and check that you can read it.

## 3. Build the Android package

Do this on a computer. [PWABuilder](https://www.pwabuilder.com) is free.

1. Open PWABuilder and enter `https://www.hllrallypoint.com`.
2. Package it for Android.
3. Package id / application id: `com.hllrallypoint.app`
4. App name: `The Rally Point`
5. Leave the site on `www.hllrallypoint.com`. Do not switch it to the address without `www`.
6. Download the **Android App Bundle**. The file ends in `.aab`.
7. If you also get an `.apk`, that is only for installing on your own phone. Play Console wants the `.aab`.

Bubblewrap, the free command-line tool, can build the same package. Use the same package id and the same `www` address. PWABuilder is the easier path if you do not use a terminal.

You will not have the signing fingerprint until this file has been uploaded once. That is normal. Upload it to the closed test next, then copy the fingerprint.

## 4. Closed testing

This is required for a **personal** Play Console account created after November 13, 2023. Google will not let that account go public until the closed test is done. An organization account does not have this wait.

What Google counts, on the day you apply:

- At least **12 testers** are opted in to the **closed** test.
- Those 12 have stayed opted in for the **14 days** right before you apply.
- If someone opts out, they stop counting. If they come back, their 14 days start over.
- **Internal testing does not count.** It has to be Closed testing.
- Invite a few extra people so one dropout does not wipe out the 14 days.

How to run it:

1. Play Console → **Test and release** → **Testing** → **Closed testing**.
2. Create a track. A name like "Friends" is fine.
3. Add an email list of at least 12 testers. 15 is safer.
4. Upload the `.aab` to that track.
5. Send the opt-in link. Each tester has to open it and join.
6. Ask them to open the app once.
7. Leave them opted in for 14 days. The dashboard shows whether you have met the rule. Do not apply early.
8. Apply for production and answer the questions about what you tested.

## 5. Paste the App signing SHA-256

Android checks that this website and the app are the same product. The check reads `https://www.hllrallypoint.com/.well-known/assetlinks.json`.

That file is already on the site, with a stand-in fingerprint:

`REPLACE_WITH_PLAY_APP_SIGNING_SHA256`

Replace that stand-in after Play has signed the app. The real value does not exist before the first upload.

1. Upload the `.aab` to the closed test and wait until Play says the release is processed.
2. Open **Test and release** → **App integrity**. On some accounts the same page is **Setup** → **App signing**, or **Release** → **App integrity**.
3. Find **App signing key certificate**. Copy its **SHA-256** fingerprint.
4. Do **not** copy the **Upload key** fingerprint. The upload key only proves you sent the file. Players receive the app signing key.
5. The fingerprint looks like `AA:BB:CC:DD:` and continues for 32 pairs, with colons between them.
6. In the site repo, open `.well-known/assetlinks.json`. Replace `REPLACE_WITH_PLAY_APP_SIGNING_SHA256` with your fingerprint. Keep the quote marks. Do not add spaces.
7. Merge that change so the live site updates.
8. On your phone, open `https://www.hllrallypoint.com/.well-known/assetlinks.json`. You should see the file as text, including `com.hllrallypoint.app` and your fingerprint. You should not see the "Off the map" page. The address should stay put and not jump to another link.

Until the real fingerprint is there, the test app can still install. Android may show the browser address bar instead of a full-screen app. After you paste the fingerprint, wait a few minutes, then install the app again from the test link.

## 6. Fill in the store listing

In Play Console open **Grow users** → **Store presence** → **Main store listing**.

Copy the title, short description, and full description from `listing.md`.

Upload these files from this folder:

- `icon-512.png` as the app icon (512 by 512)
- `feature-graphic.png` as the feature graphic (1024 by 500)
- `screenshot-home.jpg`
- `screenshot-platoons.jpg`
- `screenshot-signup.jpg`
- `screenshot-videos.jpg`

Those four screenshots are phone pictures, 1080 by 1920, of the real site. Suggested alt text, the Social category, the content-rating notes, and the data safety answers are in `listing.md`. Use those answers. Do not say the app collects location, contacts, or payments. It does not.

## 7. Upload a newer build later

1. Build a new `.aab` with the same package id, `com.hllrallypoint.app`.
2. Open the closed test, or Production after Google has approved you.
3. Create a release and upload the new `.aab`.
4. A normal update keeps the same app signing key. You do not paste a new fingerprint unless you reset that key on purpose.

## If something fails

- The assetlinks link shows "Off the map": the file is not on the live site yet. Merge the website change.
- The address changes when you open assetlinks: you used the non-www address, or the file is redirecting. Use `https://www.hllrallypoint.com/.well-known/assetlinks.json`.
- Play says the privacy policy link does not open: publish `privacy.html` first, then paste the link again.
- The app still shows a browser bar: the fingerprint is still the stand-in, or you copied the upload key instead of the app signing key.
- You cannot apply for production: the closed test does not have 12 testers opted in for the last 14 days. Internal testing does not count.
