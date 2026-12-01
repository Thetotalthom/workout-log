# One-time Google setup (for the site owner)

This lets anyone tap "Connect Google Sheets" in the app, sign in with Google, and get their own private
"Workout Log" Sheet. You do this once. Friends never see any of it. It's free.

1. Go to https://console.cloud.google.com and sign in. Click the project picker at the top, then **New project**.
   Name it `Workout Log` and click **Create**. Make sure it's selected at the top.
2. Turn on two APIs. Search the top bar for **Google Sheets API**, open it, and click **Enable**.
   Do the same for **Google Drive API**.
3. Search for **Google Auth Platform** and click **Get started**.
   - App name: `Workout Log`. Support email: your email.
   - Audience: **External**.
   - Contact email: your email. Agree to the policy and click **Create**.
4. In Google Auth Platform, open **Data Access** and click **Add or remove scopes**.
   Find `.../auth/drive.file` ("See, edit, create and delete only the specific Google Drive files you use with this app"),
   tick it, click **Update**, then **Save**.
5. Open **Audience** and click **Publish app**, then confirm. (In "Testing" mode only people you list can sign in.)
6. Open **Clients**, then **Create client**.
   - Application type: **Web application**. Name: `Workout Log site`.
   - Under **Authorized JavaScript origins**, add `https://thetotalthom.github.io`
   - Click **Create** and copy the **Client ID**. It ends in `.apps.googleusercontent.com`.
7. Put the Client ID in `config.js` as `googleClientId` (or send it to Claude to do it). It's not a secret,
   so it's fine in a public repo.

## What friends see
Tap **Connect Google Sheets**, choose their Google account, tap **Continue/Allow**. A Sheet called
"Workout Log" appears in their Google Drive. Every set they tick done is added to it. If they have no
signal, sets wait on the phone and send when they're back online. Once an hour or so Google may ask
them to tap **Sync** again to re-confirm sign-in; nothing is lost while it waits.

The app can only see the Sheet it created, not anything else in their Drive.
