/* JSON-backed news renderer.
   Reads /api/news (backed by data/news.json) and renders:
   - the homepage News & Events carousel (#news-track)
   - the public news listing (#news-list)
   - a single article / admin preview (#news-detail), with latest-news links
   If the API is unavailable, the homepage keeps its original static cards. */
(function () {
  "use strict";

  var newsDataUrl = document.currentScript
    ? new URL("../data/news.json", document.currentScript.src).toString()
    : "data/news.json";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function itemUrl(item) {
    return "news-item.html?id=" + encodeURIComponent(item.id);
  }

  function imageOf(item) {
    return item && typeof item.image === "string" && item.image.trim()
      ? escapeHtml(item.image.trim())
      : "news/images/news1.jpg";
  }

  function timeOf(item) {
    var raw = item.isoDate || item.date || item.createdAt || "";
    var time = Date.parse(raw);
    return Number.isNaN(time) ? 0 : time;
  }

  function bodyHtml(body) {
    return String(body || "")
      .split(/\n\s*\n/)
      .map(function (part) {
        var text = part.trim();
        return text ? "<p>" + escapeHtml(text).replace(/\n/g, "<br>") + "</p>" : "";
      })
      .filter(Boolean)
      .join("");
  }

  function fetchItems(url) {
    return fetch(url, { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("Could not load news");
        return response.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.items)) {
          throw new Error("Invalid news data");
        }
        return data.items;
      });
  }

  function load() {
    return fetchItems("/api/news").catch(function () {
      return fetchItems(newsDataUrl);
    });
  }

  function cardHtml(item) {
    var url = itemUrl(item);

    return (
      '<article class="w-[85%] flex-none snap-start overflow-hidden rounded-card bg-white shadow-card transition hover:shadow-brand sm:w-[46%] lg:w-[24%]">' +
      '<a href="' + url + '" class="block aspect-video overflow-hidden">' +
      '<img src="' + imageOf(item) + '" alt="' + escapeHtml(item.title) + '" class="h-full w-full object-cover" loading="lazy">' +
      "</a>" +
      '<div class="p-4">' +
      '<p class="text-xs font-semibold text-accent">' + escapeHtml(item.date) + "</p>" +
      '<h3 class="font-display mt-1 text-base font-semibold leading-snug text-gray-900">' +
      '<a href="' + url + '" class="hover:text-primary">' + escapeHtml(item.title) + "</a>" +
      "</h3>" +
      '<a href="' + url + '" class="mt-3 inline-block text-sm font-semibold text-primary hover:underline">Read more &rarr;</a>' +
      "</div>" +
      "</article>"
    );
  }

  function renderHome(items) {
    var track = document.getElementById("news-track");
    if (!track) return;
    var featured = items.filter(function (item) {
      return item.featured !== false;
    });
    if (!featured.length) return;
    track.innerHTML = featured.map(cardHtml).join("");
  }

  function renderList(items) {
    var list = document.getElementById("news-list");
    if (!list) return;

    if (!items.length) {
      list.innerHTML = '<p class="text-gray-500">No news has been published yet.</p>';
      return;
    }

    list.innerHTML = items
      .slice()
      .sort(function (a, b) {
        return timeOf(b) - timeOf(a);
      })
      .map(function (item) {
        var url = itemUrl(item);

        return (
          '<article class="dw-lift dw-news-card">' +
          '<a href="' + url + '" class="dw-news-card-media">' +
          '<img src="' + imageOf(item) + '" alt="' + escapeHtml(item.title) + '" loading="lazy">' +
          "</a>" +
          '<div class="dw-news-card-content">' +
          '<p class="dw-news-card-date">' + escapeHtml(item.date) + "</p>" +
          '<h2 class="font-display dw-news-card-title">' +
          '<a href="' + url + '">' + escapeHtml(item.title) + "</a>" +
          "</h2>" +
          (item.excerpt ? '<p class="dw-news-card-excerpt">' + escapeHtml(item.excerpt) + "</p>" : "") +
          '<a href="' + url + '" class="dw-news-card-link">Read more &rarr;</a>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function latestHtml(items, currentId) {
    var latest = items
      .filter(function (item) {
        return item.id !== currentId;
      })
      .slice()
      .sort(function (a, b) {
        return timeOf(b) - timeOf(a);
      })
      .slice(0, 5);

    if (!latest.length) return "";

    return (
      '<aside class="dw-news-latest" aria-labelledby="dw-latest-title">' +
      '<h2 id="dw-latest-title">Latest News</h2>' +
      latest
        .map(function (item) {
          return (
            '<a href="' + itemUrl(item) + '">' + escapeHtml(item.title) + "</a>"
          );
        })
        .join("") +
      '<a class="dw-news-all" href="news.html">View all news &rarr;</a>' +
      "</aside>"
    );
  }

  function renderDetail(items) {
    var root = document.getElementById("news-detail");
    if (!root) return;

    var id = new URLSearchParams(window.location.search).get("id");
    var item = items.find(function (entry) {
      return entry.id === id;
    });

    if (!item) {
      root.innerHTML = '<p class="text-gray-600">That news item was not found. <a class="text-primary hover:underline" href="news.html">Back to all news</a>.</p>';
      return;
    }

    var preview = new URLSearchParams(window.location.search).get("preview") === "1";
    var banner = preview
      ? '<div class="mb-6 rounded-card bg-accent/10 p-4 text-sm font-semibold text-primary">Preview mode &mdash; <a class="underline" href="../admin/index.html">return to admin</a></div>'
      : "";

    root.innerHTML =
      '<div class="dw-news-layout">' +
      '<article class="dw-news-article">' +
      banner +
      '<p class="text-xs font-semibold text-accent">' + escapeHtml(item.date) + "</p>" +
      '<h1 class="font-display mt-2 text-3xl font-bold text-gray-900 md:text-4xl">' + escapeHtml(item.title) + "</h1>" +
      '<img src="' + imageOf(item) + '" alt="' + escapeHtml(item.title) + '" class="dw-news-image mt-6">' +
      '<div class="dw-news-body mt-6">' + bodyHtml(item.body) + "</div>" +
      '<div class="mt-8"><a class="text-sm font-semibold text-primary hover:underline" href="news.html">&larr; Back to all news</a></div>' +
      "</article>" +
      latestHtml(items, item.id) +
      "</div>";

    document.title = item.title + " - Dockworkers Branch (Nigeria)";
  }

  function renderLoadError() {
    var message = '<p class="text-gray-600">News could not be loaded. Please try again later.</p>';
    var list = document.getElementById("news-list");
    var detail = document.getElementById("news-detail");
    if (list) list.innerHTML = message;
    if (detail) detail.innerHTML = message;
  }

  function init() {
    if (!document.getElementById("news-track") && !document.getElementById("news-list") && !document.getElementById("news-detail")) {
      return;
    }

    load()
      .then(function (items) {
        renderHome(items);
        renderList(items);
        renderDetail(items);
      })
      .catch(renderLoadError);
  }

  window.DWNews = {
    load: load,
    escapeHtml: escapeHtml,
    itemUrl: itemUrl,
    bodyHtml: bodyHtml,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
