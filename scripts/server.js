const http = require("http");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

const root = path.resolve(__dirname, "..");
const port = 8792;
const newsFile = path.join(root, "data", "news.json");
const videosFile = path.join(root, "data", "videos.json");
const adminFile = path.join(root, "data", "admin.json");
const imageDir = path.join(root, "news", "images");
const maxUploadBytes = 12 * 1024 * 1024;
const sessionMs = 8 * 60 * 60 * 1000;
const sessions = new Map();
const failures = new Map();

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".pdf": "application/pdf",
  ".ico": "image/x-icon",
};

function sendJson(res, status, payload, extraHeaders) {
  res.writeHead(
    status,
    Object.assign(
      { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      extraHeaders || {}
    )
  );
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxUploadBytes) {
        tooLarge = true;
        reject(new Error("Upload is too large (maximum 12 MB)"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (tooLarge) return;
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(new Error("Invalid JSON body"));
      }
    });

    req.on("error", reject);
  });
}

/* ---------- password + sessions ---------- */

function readAdminConfig() {
  try {
    const config = JSON.parse(fs.readFileSync(adminFile, "utf8"));
    if (config && config.salt && config.hash) return config;
  } catch (error) {
    // No config yet: first-run setup is required.
  }
  return null;
}

function writeAdminConfig(config) {
  fs.mkdirSync(path.dirname(adminFile), { recursive: true });
  const temp = `${adminFile}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  fs.renameSync(temp, adminFile);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), Buffer.from(salt, "hex"), 64).toString("hex");
}

function makeConfig(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  return {
    version: 1,
    salt,
    hash: hashPassword(password, salt),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function passwordMatches(password, config) {
  const supplied = Buffer.from(hashPassword(password, config.salt), "hex");
  const stored = Buffer.from(config.hash, "hex");
  return supplied.length === stored.length && crypto.timingSafeEqual(supplied, stored);
}

function sessionToken(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\s*)dw_admin=([a-f0-9]{64})/);
  return match ? match[1] : null;
}

function isAuthenticated(req) {
  const token = sessionToken(req);
  if (!token) return false;
  const session = sessions.get(token);
  if (!session) return false;
  if (session.expires < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function cookieFor(token, maxAgeSeconds) {
  return `dw_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}`;
}

function startSession(res) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { expires: Date.now() + sessionMs });
  return cookieFor(token, Math.floor(sessionMs / 1000));
}

function clientIp(req) {
  return req.socket.remoteAddress || "unknown";
}

function isLocked(ip) {
  const record = failures.get(ip);
  if (!record) return false;
  if (record.until > Date.now()) return true;
  failures.delete(ip);
  return false;
}

function recordFailure(ip) {
  const record = failures.get(ip) || { count: 0, until: 0 };
  record.count += 1;
  if (record.count >= 5) {
    record.until = Date.now() + 60 * 1000;
    record.count = 0;
  }
  failures.set(ip, record);
}

function validPassword(password) {
  return typeof password === "string" && password.length >= 6;
}

async function handleAuthApi(req, res, pathname) {
  if (pathname === "/api/session" && req.method === "GET") {
    return sendJson(res, 200, {
      authenticated: isAuthenticated(req),
      needsSetup: !readAdminConfig(),
    });
  }

  if (pathname === "/api/setup" && req.method === "POST") {
    if (readAdminConfig()) {
      return sendJson(res, 403, { error: "A password has already been set" });
    }
    const body = await readJsonBody(req);
    if (!validPassword(body.password)) {
      return sendJson(res, 400, { error: "Password must be at least 6 characters" });
    }
    if (body.password !== body.confirm) {
      return sendJson(res, 400, { error: "Passwords do not match" });
    }
    writeAdminConfig(makeConfig(body.password));
    return sendJson(res, 201, { ok: true }, { "Set-Cookie": startSession(res) });
  }

  if (pathname === "/api/login" && req.method === "POST") {
    const config = readAdminConfig();
    if (!config) return sendJson(res, 400, { error: "Set an admin password first" });

    const ip = clientIp(req);
    if (isLocked(ip)) {
      return sendJson(res, 429, { error: "Too many attempts. Try again in a minute." });
    }

    const body = await readJsonBody(req);
    if (!passwordMatches(body.password || "", config)) {
      recordFailure(ip);
      return sendJson(res, 401, { error: "Incorrect password" });
    }

    failures.delete(ip);
    return sendJson(res, 200, { ok: true }, { "Set-Cookie": startSession(res) });
  }

  if (pathname === "/api/logout" && req.method === "POST") {
    const token = sessionToken(req);
    if (token) sessions.delete(token);
    return sendJson(res, 200, { ok: true }, {
      "Set-Cookie": cookieFor("", 0),
    });
  }

  if (pathname === "/api/password" && req.method === "POST") {
    if (!isAuthenticated(req)) return sendJson(res, 401, { error: "Not authenticated" });

    const config = readAdminConfig();
    if (!config) return sendJson(res, 400, { error: "No password is configured" });

    const body = await readJsonBody(req);
    if (!passwordMatches(body.currentPassword || "", config)) {
      return sendJson(res, 401, { error: "Current password is incorrect" });
    }
    if (!validPassword(body.newPassword)) {
      return sendJson(res, 400, { error: "New password must be at least 6 characters" });
    }
    if (body.newPassword !== body.confirm) {
      return sendJson(res, 400, { error: "New passwords do not match" });
    }

    writeAdminConfig(makeConfig(body.newPassword));
    return sendJson(res, 200, { ok: true });
  }

  return null;
}

/* ---------- news + pictures ---------- */

function readNews() {
  try {
    const data = JSON.parse(fs.readFileSync(newsFile, "utf8"));
    if (!data || !Array.isArray(data.items)) throw new Error("Invalid news file");
    return { version: 1, items: data.items };
  } catch (error) {
    return { version: 1, items: [] };
  }
}

function writeNews(data) {
  fs.mkdirSync(path.dirname(newsFile), { recursive: true });
  const temp = `${newsFile}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  fs.renameSync(temp, newsFile);
}

function readVideos() {
  try {
    const data = JSON.parse(fs.readFileSync(videosFile, "utf8"));
    if (!data || !Array.isArray(data.items)) throw new Error("Invalid videos file");
    return { version: 1, items: data.items };
  } catch (error) {
    return { version: 1, items: [] };
  }
}

function writeVideos(data) {
  fs.mkdirSync(path.dirname(videosFile), { recursive: true });
  const temp = `${videosFile}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  fs.renameSync(temp, videosFile);
}

function safeVideoId(value) {
  if (typeof value !== "string") return null;
  const id = value.trim();
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

function normalizeVideos(items) {
  const seen = new Set();
  const now = new Date().toISOString();

  return items
    .map((entry) => {
      const id = safeVideoId(entry && entry.id);
      if (!id || seen.has(id)) return null;
      seen.add(id);

      const title =
        typeof entry.title === "string" && entry.title.trim()
          ? entry.title.trim().slice(0, 180)
          : id;

      return {
        id,
        title,
        createdAt: entry.createdAt || now,
        updatedAt: now,
      };
    })
    .filter(Boolean);
}

function safeImageName(name) {
  if (typeof name !== "string") return null;
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!base || base.startsWith(".")) return null;
  if (!/\.(jpe?g|png|gif|webp|svg)$/i.test(base)) return null;
  return base;
}

function listImages() {
  fs.mkdirSync(imageDir, { recursive: true });
  return fs
    .readdirSync(imageDir)
    .map(safeImageName)
    .filter((name) => name && fs.statSync(path.join(imageDir, name)).isFile())
    .map((name) => ({
      name,
      path: `news/images/${name}`,
      size: fs.statSync(path.join(imageDir, name)).size,
      modified: fs.statSync(path.join(imageDir, name)).mtime.toISOString(),
    }))
    .sort((a, b) => b.modified.localeCompare(a.modified));
}

async function handleApi(req, res, pathname, params) {
  // GET /api/news stays public so the website can display news without logging in.
  if (pathname === "/api/news" && req.method === "GET") {
    return sendJson(res, 200, readNews());
  }

  if (pathname === "/api/news" && req.method === "PUT") {
    if (!isAuthenticated(req)) return sendJson(res, 401, { error: "Not authenticated" });
    const body = await readJsonBody(req);
    if (!body || !Array.isArray(body.items)) {
      return sendJson(res, 400, { error: "Invalid news data" });
    }
    const data = { version: 1, items: body.items };
    writeNews(data);
    return sendJson(res, 200, data);
  }

  // GET /api/videos stays public so the homepage can show the video carousel.
  if (pathname === "/api/videos" && req.method === "GET") {
    return sendJson(res, 200, readVideos());
  }

  if (pathname === "/api/videos" && req.method === "PUT") {
    if (!isAuthenticated(req)) return sendJson(res, 401, { error: "Not authenticated" });
    const body = await readJsonBody(req);
    if (!body || !Array.isArray(body.items)) {
      return sendJson(res, 400, { error: "Invalid video data" });
    }
    const data = { version: 1, items: normalizeVideos(body.items) };
    writeVideos(data);
    return sendJson(res, 200, data);
  }

  if (pathname === "/api/images" && req.method === "GET") {
    if (!isAuthenticated(req)) return sendJson(res, 401, { error: "Not authenticated" });
    return sendJson(res, 200, { images: listImages() });
  }

  if (pathname === "/api/images" && req.method === "POST") {
    if (!isAuthenticated(req)) return sendJson(res, 401, { error: "Not authenticated" });
    const body = await readJsonBody(req);
    const name = safeImageName(body.name);
    const dataUrl = typeof body.data === "string" ? body.data : "";

    if (!name) return sendJson(res, 400, { error: "Invalid file name. Use JPG, PNG, GIF, WEBP or SVG." });
    if (!/^data:image\/[a-z0-9.+-]+;base64,/i.test(dataUrl)) {
      return sendJson(res, 400, { error: "Invalid image data" });
    }

    const buffer = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
    if (!buffer.length) return sendJson(res, 400, { error: "Image is empty" });

    fs.mkdirSync(imageDir, { recursive: true });
    let finalName = name;
    if (fs.existsSync(path.join(imageDir, finalName))) {
      const extension = path.extname(name);
      finalName = `${path.basename(name, extension)}-${Date.now()}${extension}`;
    }
    fs.writeFileSync(path.join(imageDir, finalName), buffer);

    return sendJson(res, 201, {
      name: finalName,
      path: `news/images/${finalName}`,
      size: buffer.length,
    });
  }

  if (pathname === "/api/images" && req.method === "DELETE") {
    if (!isAuthenticated(req)) return sendJson(res, 401, { error: "Not authenticated" });
    const name = safeImageName(params.get("name"));
    if (!name) return sendJson(res, 400, { error: "Invalid file name" });

    const file = path.join(imageDir, name);
    if (!fs.existsSync(file)) return sendJson(res, 404, { error: "Image not found" });
    fs.unlinkSync(file);

    const data = readNews();
    let cleared = 0;
    data.items.forEach((item) => {
      if (typeof item.image !== "string") return;
      const normalized = item.image.replace(/\\/g, "/");
      if (normalized === `news/images/${name}` || normalized.endsWith(`/${name}`)) {
        item.image = "";
        cleared += 1;
      }
    });
    if (cleared) writeNews(data);

    return sendJson(res, 200, { ok: true, cleared });
  }

  return sendJson(res, 404, { error: "Unknown API endpoint" });
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname.startsWith("/api/")) {
      try {
        const authResult = await handleAuthApi(req, res, pathname);
        if (authResult !== null) return;
        await handleApi(req, res, pathname, url.searchParams);
      } catch (error) {
        if (!res.headersSent) sendJson(res, 500, { error: error.message });
      }
      return;
    }

    if (pathname === "/admin/index.html" && !isAuthenticated(req)) {
      res.writeHead(302, { Location: "/admin/login.html" }).end();
      return;
    }

    const relative = pathname.replace(/^\/+/, "") || "index.html";
    let filePath = path.join(root, relative);
    if (!filePath.startsWith(root)) {
      res.writeHead(403).end("Forbidden");
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (!err && stats.isDirectory()) {
        filePath = path.join(filePath, "index.html");
        fs.stat(filePath, (indexErr, indexStats) => {
          if (indexErr || !indexStats.isFile()) {
            res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
            return;
          }
          serveFile(filePath, indexStats);
        });
        return;
      }

      if (err || !stats.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
        return;
      }

      serveFile(filePath, stats);

      function serveFile(resolvedPath, resolvedStats) {
      const ext = path.extname(resolvedPath).toLowerCase();
      const headers = {
        "Content-Type": types[ext] || "application/octet-stream",
        "Cache-Control": "no-store",
        "Content-Length": resolvedStats.size,
      };

      if (ext === ".mp4") {
        headers["Accept-Ranges"] = "bytes";

        if (req.headers.range) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
          if (!match || (!match[1] && !match[2])) {
            res.writeHead(416, { "Content-Range": `bytes */${resolvedStats.size}` }).end();
            return;
          }

          let start;
          let end;
          if (!match[1]) {
            const suffixLength = Number(match[2]);
            if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
              res.writeHead(416, { "Content-Range": `bytes */${resolvedStats.size}` }).end();
              return;
            }
            start = Math.max(resolvedStats.size - suffixLength, 0);
            end = resolvedStats.size - 1;
          } else {
            start = Number(match[1]);
            end = match[2] ? Number(match[2]) : resolvedStats.size - 1;
          }

          if (
            !Number.isSafeInteger(start) ||
            !Number.isSafeInteger(end) ||
            start < 0 ||
            start >= resolvedStats.size ||
            end < start
          ) {
            res.writeHead(416, { "Content-Range": `bytes */${resolvedStats.size}` }).end();
            return;
          }

          end = Math.min(end, resolvedStats.size - 1);
          headers["Content-Length"] = end - start + 1;
          headers["Content-Range"] = `bytes ${start}-${end}/${resolvedStats.size}`;
          res.writeHead(206, headers);
          if (req.method === "HEAD") {
            res.end();
            return;
          }
          fs.createReadStream(resolvedPath, { start, end }).pipe(res);
          return;
        }
      }

      res.writeHead(200, headers);
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      fs.createReadStream(resolvedPath).pipe(res);
      }
    });
  })
  .listen(port, "127.0.0.1", () => {
    console.log(`Serving ${root} at http://127.0.0.1:${port}`);
    console.log(`Admin: http://127.0.0.1:${port}/admin/index.html`);
  });
