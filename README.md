# Massage Minute

A massage timer and shared diary for two phones. The page is hosted free on GitHub Pages, and the data lives in a Google Sheet in Randy's Drive.

- `index.html`: the whole app (one file).
- `apps-script/Code.gs`: the backend. It goes into the Google Sheet's Apps Script and is **not** run from GitHub.

## How it works
- Every change saves on the phone first, then syncs to the Sheet. One request sends local changes and pulls everyone else's.
- Newest edit wins per massage. Deletes sync to both phones.
- It works offline and catches up the next time the page opens or the phone gets signal.
- The passphrase is never in this repo. It lives in `Code.gs` (in Drive) and on each phone.

## One-time setup
1. **Sheet:** In Google Drive (Gdrive_2026), create a new Google Sheet named `Massage Minute Data`.
2. **Script:** In the Sheet, open Extensions → Apps Script. Paste `apps-script/Code.gs` over the default code, set `PASSPHRASE` to something long, and save.
3. **Deploy:** Click Deploy → New deployment → gear icon → Web app.
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click Deploy, approve the permission prompts (Advanced → Go to project → Allow), then copy the **Web app URL** (it ends in `/exec`).
4. **Wire it in:** In `index.html`, paste that URL into `SYNC_URL`. Optionally paste the Spotify playlist link into `SPOTIFY_PLAYLIST_URL`.
5. **Host:** Create a **public** GitHub repo named `Massage_Minutes` and add `index.html` and this folder. Then go to Settings → Pages → Deploy from branch → `main` / root. The site goes live at `https://randalltb2022.github.io/Massage_Minutes/`.
6. **Connect phones:** Open `https://randalltb2022.github.io/Massage_Minutes/#key=YOUR-PASSPHRASE` once on each phone. The page saves the passphrase and clears it from the address bar. You can also go to Stats → Shared diary and type it in.
7. **Bring old history over:** On the old Claude artifact, tap Stats → Copy log on each phone, save the text as a `.json` file, then tap Import log on the new site. It syncs up automatically.

## Changing the backend later
Edit `Code.gs`, then go to Deploy → Manage deployments → pencil icon → Version: New version → Deploy. The URL stays the same.

## Test
Open `index.html?speed=60` to run the clock 60× faster.
