# Deployment Guide — dockworkersnigeria.org.ng

Flat static site (no Node, no build, no database), but a deep multi-folder
tree (executives/, gallery/, news/, districts/, etc.) — deploys use `rsync`
over the whole tree rather than copying files by hand one at a time.

**Deploys are additive, not mirrored.** No `--delete` — rsync only adds/
updates files, never removes anything from the server. The server holds
files not tracked in this repo (CyberPanel's `404.html`/`404.shtml`, the
ACME `.well-known/acme-challenge/` dir used for SSL renewal, and old
`__MACOSX`/zip clutter from a past manual deploy) and a mirrored sync would
wipe all of it. If a cleanup deploy is ever wanted, treat `--delete` as an
explicit, separately-confirmed one-off — never the default.

---

## 1. Architecture

| Thing | Value |
|-------|-------|
| Server (SSH) | `ssh root@207.180.250.238` (host `panel.inett.site`) — shared box, also runs adirebyife.com, the-put-together-woman.inett.site, others |
| Control panel / web server | CyberPanel / **OpenLiteSpeed** — serves files straight from disk, no proxy, no app process, no restart needed after deploy |
| Site system user | `dockw5488:dockw5488` — **different from the-put-together-woman's `thepu9824`, don't mix up ownership commands between the two** |
| Doc root | `/home/dockworkersnigeria.org.ng/public_html` |
| Source of truth | this git repo, working tree, once committed |
| Git remote | `origin` → `git@github.com:brainiac001/Dockworkers-Nigeria.git` (SSH — HTTPS fails non-interactively), branch `master` |

> **Shared box:** other sites here run pm2/Node processes (e.g. adirebyife.com). This site has none — never touch pm2 or other sites' files while working here.

> **Known clutter, deliberately not cleaned up:** `dockworkersnigeria.org.ng.zip` (~87MB) and `dockworkers part file.zip` (~9.7MB) sit in `public_html`, publicly downloadable, alongside `__MACOSX` junk. The additive deploy below won't touch them.

---

## 2. Deploy

Requires SSH key access (`ssh root@207.180.250.238 hostname` → `panel.inett.site`) and local `rsync`.

```bash
cd "dockworkers"

# 1. commit & push — git history should always match what's live
git add <changed files> && git commit -m "..." && git push origin master

# 2. dry run — review before applying, confirm nothing unexpected
rsync -avzn \
  --exclude='.git' --exclude='.vscode' --exclude='node_modules' \
  --exclude='.DS_Store' --exclude='DEPLOYMENT.md' \
  ./ root@207.180.250.238:/home/dockworkersnigeria.org.ng/public_html/

# 3. apply (same command, drop the n from -avzn)
rsync -avz \
  --exclude='.git' --exclude='.vscode' --exclude='node_modules' \
  --exclude='.DS_Store' --exclude='DEPLOYMENT.md' \
  ./ root@207.180.250.238:/home/dockworkersnigeria.org.ng/public_html/

# 4. fix ownership — rsync-as-root leaves files root-owned, site serves as dockw5488
ssh root@207.180.250.238 "
  cd /home/dockworkersnigeria.org.ng/public_html
  chown -R dockw5488:dockw5488 .
  find . -type d -exec chmod 755 {} +
  find . -type f -exec chmod 644 {} +
"

# 5. verify
curl -s -o /dev/null -w "%{http_code}\n" https://dockworkersnigeria.org.ng/   # expect 200
```

Browsers may cache assets client-side — hard-refresh if a change doesn't show visually.

---

## 3. Rollback

No automatic per-deploy backup with this rsync flow. To roll back:

```bash
cd "dockworkers"
git log --oneline -10               # find the commit to revert to
git checkout <commit-hash> -- .     # or `git revert`
```

Then re-run the deploy (§2, steps 2–4). Because deploys are additive, files
added by commits after your target won't be removed automatically — delete
those by hand over SSH if a rollback truly needs them gone.

For a point-in-time snapshot before a risky deploy:
```bash
ssh root@207.180.250.238 "cd /home/dockworkersnigeria.org.ng && tar czf backup-\$(date +%Y%m%d-%H%M%S).tar.gz public_html"
```

---

## 4. Taking the site down / bringing it back up

For maintenance windows or emergencies — takes the site fully offline (every
path returns a bare `503`, empty body, no message) without touching any
deployed files or the VPS itself. Only two extra files sit at the doc root
(`.htaccess`, `down.php`) and are removed to restore.

**Why not a plain `RewriteRule ... [R=503]`:** tried first, but OpenLiteSpeed
serves its own built-in 503 page instead of respecting `ErrorDocument` when
the status is forced via `mod_rewrite`'s `R` flag — you get LiteSpeed's
"The server is temporarily busy, try again later!" page instead of a blank
one. Routing through a tiny PHP script that calls `http_response_code(503)`
directly sidesteps that and returns a genuinely empty body. PHP is already
configured for this vhost (`lsapi:dockw5488`), so no server changes needed.

**Take it down:**
```bash
# 1. back up whatever .htaccess currently lives on the server (empty by default here)
ssh root@207.180.250.238 "cp /home/dockworkersnigeria.org.ng/public_html/.htaccess /home/dockworkersnigeria.org.ng/public_html/.htaccess.original-backup"

# 2. upload the down-for-maintenance files
scp .htaccess down.php root@207.180.250.238:/home/dockworkersnigeria.org.ng/public_html/

# 3. fix ownership/permissions
ssh root@207.180.250.238 "
  chown dockw5488:dockw5488 /home/dockworkersnigeria.org.ng/public_html/.htaccess /home/dockworkersnigeria.org.ng/public_html/down.php
  chmod 644 /home/dockworkersnigeria.org.ng/public_html/.htaccess /home/dockworkersnigeria.org.ng/public_html/down.php
"

# 4. reload OpenLiteSpeed — required, see note below
ssh root@207.180.250.238 "/usr/local/lsws/bin/lswsctrl reload"

# 5. verify — expect 503, 0 bytes
curl -s -w "\nstatus: %{http_code}, bytes: %{size_download}\n" https://dockworkersnigeria.org.ng/
```

**Bring it back up:**
```bash
ssh root@207.180.250.238 "
  rm /home/dockworkersnigeria.org.ng/public_html/.htaccess /home/dockworkersnigeria.org.ng/public_html/down.php
  mv /home/dockworkersnigeria.org.ng/public_html/.htaccess.original-backup /home/dockworkersnigeria.org.ng/public_html/.htaccess
  /usr/local/lsws/bin/lswsctrl reload
"
curl -s -o /dev/null -w "%{http_code}\n" https://dockworkersnigeria.org.ng/   # expect 200
```

> **`lswsctrl reload` is required, not optional:** OpenLiteSpeed's worker
> processes each cache `.htaccess` independently and don't reliably pick up
> changes live — without a reload, some requests still hit the old rules
> while others don't, so the site flickers between up and down instead of
> reliably going either way. `reload` (= `restart` in `lswsctrl`, despite the
> name) is graceful/zero-downtime and only affects this box's web server
> process, not other sites' data — confirmed `adirebyife.com` stays on 200
> across a reload.

> **`.htaccess.original-backup`:** the server already had its own empty
> `.htaccess` not tracked in this repo — always back it up (step 1) before
> overwriting, and restore it exactly (don't just delete) rather than
> assuming empty.

---

## 5. Troubleshooting

| Symptom | Fix |
|---------|-----|
| Site not returning 200 | `ssh root@207.180.250.238 "systemctl status lsws"` — OpenLiteSpeed is shared across all sites on the box, likely cause. |
| Change deployed but not visible | Client-side cache — hard refresh, or `curl` directly to bypass it. |
| `rsync`/`ssh` hangs or refuses | Check SSH key is loaded (`ssh root@207.180.250.238 hostname`). |
| Files wrong owner after sync | Re-run step 4 (`chown -R dockw5488:dockw5488`). |
| A locally-deleted file is still live | Expected (no `--delete`) — remove it by hand over SSH. |
| Site intentionally down but responses are inconsistent (sometimes 200, sometimes 503) | `lswsctrl reload` wasn't run, or wasn't picked up yet — re-run §4 step 4. |

---

## 6. With Claude Code

Claude has shell + SSH access and can run the whole flow: "Deploy dockworkers
to the server" (§2, shows the dry-run before applying), "Check the dockworkers
site is up" (verify curl), "Roll back dockworkers to the last commit" (§3),
"Take the dockworkers site down / bring it back up" (§4).
It will not touch pm2/other sites' files, add `--delete` without asking, or
skip the dry-run/ownership/verify steps.
