# News admin

The admin manages news through a real JSON file and real image files. It needs the
included local Node server (a plain static host cannot write files).

## Start

```powershell
node scripts/server.js
```

Then open:

- Admin: `http://127.0.0.1:8792/admin/index.html`
- Website: `http://127.0.0.1:8792/index.html`
- All news: `http://127.0.0.1:8792/news.html`

On the first visit you will be asked to **create the admin password**. It is saved
as a salted hash in `data/admin.json` (never as plain text). After that, every visit
to the admin requires sign-in. **Change password** and **Sign out** are in the
admin header. Sessions last 8 hours; five failed attempts trigger a 1-minute lockout.
If the password is ever lost, delete `data/admin.json` and reload the login page to set a new one.

## What it does

- **News tab** — add, edit, preview and delete articles. "Show on homepage carousel"
  controls whether an item appears in the homepage News & Events strip.
- **Preview** — opens the article in the website's own layout with a preview banner.
- **Pictures tab** — upload, use and delete images. Uploads go to `news/images/`.
  Deleting a picture also clears it from any article that used it.
- Data is stored in `data/news.json`. The server writes it atomically on every save.

The homepage carousel and the public news pages read from the same JSON file, so
saved changes appear on the website immediately. If the API is unavailable, the
homepage keeps its original static cards.

The server listens only on `127.0.0.1`. The admin page and every editing API are
password-protected; public news reading stays open so the website keeps working.
Back up `data/news.json`, `data/admin.json` and `news/images/` before bulk changes.
