# FamilyFlix

Static site. No build step.

## Add a video
1. Upload it to the Drive folder (folder must stay "Anyone with the link – Viewer").
2. Add an entry to `videos.json` (copy the Drive file ID from its share link):
   `{"id":"FILE_ID","title":"...","year":"1995","collection":"The 1990s","description":"..."}`
   Optional: `"thumbnail":"https://..."` to use your own still image, `"featured":true` for the top banner.

## Auto-list the folder (optional)
Put a Google API key (Drive API enabled, restricted to your site URL) in `config.js`.
New uploads then appear automatically (title/year parsed from the filename like `1988-1989 Moving to Tucson.mp4`);
add them to `videos.json` only to give them a description.

## Host free on GitHub Pages
Push these files to a repo -> Settings -> Pages -> deploy from `main` / root.

## Thumbnails
Save a still image in `thumbs/` and set `"thumbnail": "thumbs/<file>.png"` on the video in `videos.json`.

## Letting family edit and comment titles, descriptions and thumbnails
See `backend/Code.gs` (setup steps are in its header). Deploy it as a Google Apps Script web app on a Google Sheet,
set a family `PASSCODE`, then paste the web app URL into `EDIT_URL` in `config.js`. Anyone with the passcode can then
click **Edit details** on a video. Edits are stored in the Sheet and override `videos.json`.

## Our own video player (optional)
With `API_KEY` set in `config.js`, videos play in the site's own player: controls fade after 2.5 seconds, tap to show or hide them,
double-tap a side to skip 10 seconds. If a video can't be streamed that way, the Google Drive player is used instead.
Without a key, the Google Drive player is always used (its controls belong to Google and can't be changed).
