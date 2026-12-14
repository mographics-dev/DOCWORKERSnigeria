/* Homepage video carousel.
   Videos come from /api/videos (backed by data/videos.json) so the admin can
   add and delete them. The original list remains as a fallback if the API is
   unavailable, so the public page never loses its videos. */
(function () {
  "use strict";

  var FALLBACK_VIDEOS = [
    { id: "ls9oMOON3R0", title: "Dockworkers Branch Election Pt1" },
    { id: "mfYU35Mas-Q", title: "Dockworkers Branch Election Pt2" },
    { id: "pVSQHGG6FSU", title: "Dockworkers District Election - Apapa District One" },
    { id: "9Sk0eWbmEJc", title: "Dockworkers District Election - Apapa District Three" },
    { id: "iFPRQcXVs4U", title: "Dockworkers District Election - Apapa District Two" },
    { id: "gARMQWdUxnQ", title: "Dockworkers District Election - Haulage District" },
    { id: "uGcfdgfHm7k", title: "Dockworkers District Election - Ikorodu District" },
    { id: "F77aZx6GZ1w", title: "Dockworkers District Election - Barge Bonded Terminal" },
    { id: "PIs3l-NZTzk", title: "Dockworkers District Election - Jetty District" },
    { id: "nHYpn5NYSUE", title: "Dockworkers District Election - Lekki District One" },
    { id: "7KC4oQD5o68", title: "Dockworkers District Election - Lekki District Two" },
    { id: "CzUXb4rOXDU", title: "Dockworkers District Election - Pool District" },
    { id: "WQ0dJa6jixM", title: "Dockworkers District Election - Ptml District" },
  ];

  var PLAY_ICON_SVG =
    '<svg viewBox="0 0 68 48" width="100%" height="100%" aria-hidden="true">' +
    '<path d="M34 2c-7 0-24 .6-28.3 1.9C3 4.7 1.3 6.5.6 9.2 0 12 0 24 0 24s0 12 .6 14.8c.7 2.7 2.4 4.5 5.1 5.3C10 45.4 34 46 34 46s24-.6 28.3-1.9c2.7-.8 4.4-2.6 5.1-5.3.6-2.8.6-14.8.6-14.8s0-12-.6-14.8c-.7-2.7-2.4-4.5-5.1-5.3C58 2.6 41 2 34 2z" fill="#ffffff" opacity="0.92"></path>' +
    '<path d="M27 34.5V13.5L46 24 27 34.5z" fill="#026bb7"></path>' +
    "</svg>";

  function safeId(value) {
    var id = String(value == null ? "" : value).trim();
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var track = document.getElementById("video-track");
    var thumbstrip = document.getElementById("video-thumbstrip");
    var prevBtn = document.getElementById("video-prev");
    var nextBtn = document.getElementById("video-next");

    if (!track || !thumbstrip || !window.Carousel) {
      return;
    }

    function init(videos) {
      var seen = {};
      var usable = videos
        .map(function (video) {
          var id = safeId(video && video.id);
          if (!id || seen[id]) return null;
          seen[id] = true;
          return {
            id: id,
            title: String((video && video.title) || "").trim() || id,
          };
        })
        .filter(Boolean);

      if (!usable.length) {
        track.innerHTML =
          '<p class="w-full py-12 text-center text-gray-500">No videos have been added yet.</p>';
        thumbstrip.innerHTML = "";
        prevBtn.hidden = true;
        nextBtn.hidden = true;
        return;
      }

      var slideFrames = [];
      var thumbEls = [];

      function loadVideo(video, frame) {
        var iframe = document.createElement("iframe");
        iframe.src = "https://www.youtube.com/embed/" + video.id + "?autoplay=1&rel=0";
        iframe.title = video.title;
        iframe.allow =
          "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        iframe.allowFullscreen = true;
        iframe.className = "absolute inset-0 h-full w-full border-0";
        frame.innerHTML = "";
        frame.appendChild(iframe);
      }

      function stopVideo(video, frame) {
        if (!frame.querySelector("iframe")) {
          return;
        }
        frame.innerHTML = "";
        frame.appendChild(buildPlayButton(video, frame));
      }

      function buildPlayButton(video, frame) {
        var button = document.createElement("button");
        button.type = "button";
        button.className =
          "absolute inset-0 h-full w-full cursor-pointer border-0 bg-black p-0";
        button.setAttribute("aria-label", "Play video: " + video.title);

        var thumb = document.createElement("img");
        thumb.className =
          "h-full w-full object-cover opacity-85 transition duration-300 hover:opacity-65 hover:scale-[1.03]";
        thumb.src = "https://img.youtube.com/vi/" + video.id + "/hqdefault.jpg";
        thumb.alt = video.title + " thumbnail";
        thumb.loading = "lazy";

        var icon = document.createElement("span");
        icon.className =
          "absolute left-1/2 top-1/2 h-12 w-[68px] -translate-x-1/2 -translate-y-1/2";
        icon.innerHTML = PLAY_ICON_SVG;

        button.appendChild(thumb);
        button.appendChild(icon);
        button.addEventListener("click", function () {
          loadVideo(video, frame);
        });

        return button;
      }

      usable.forEach(function (video) {
        var slide = document.createElement("div");
        slide.className = "w-full flex-none snap-start px-0";

        var frame = document.createElement("div");
        frame.className =
          "relative aspect-video w-full overflow-hidden rounded-card bg-black shadow-brand";
        frame.appendChild(buildPlayButton(video, frame));
        slide.appendChild(frame);

        var caption = document.createElement("p");
        caption.className = "mt-3 text-center text-lg font-semibold text-gray-800";
        caption.textContent = video.title;
        slide.appendChild(caption);

        track.appendChild(slide);
        slideFrames.push({ video: video, frame: frame });

        var thumb = document.createElement("button");
        thumb.type = "button";
        thumb.className =
          "thumb relative aspect-video w-[150px] flex-none overflow-hidden rounded-thumb border-2 border-transparent bg-black opacity-75 transition hover:opacity-100";
        thumb.setAttribute("aria-label", "Show video: " + video.title);

        var thumbImg = document.createElement("img");
        thumbImg.className = "h-full w-full object-cover";
        thumbImg.src = "https://img.youtube.com/vi/" + video.id + "/mqdefault.jpg";
        thumbImg.alt = "";
        thumbImg.loading = "lazy";

        var thumbTitle = document.createElement("span");
        thumbTitle.className =
          "thumb-title absolute inset-x-0 bottom-0 block overflow-hidden whitespace-nowrap px-2 pb-1.5 pt-3.5 text-left text-xs font-semibold text-white text-ellipsis";
        thumbTitle.textContent = video.title;

        thumb.appendChild(thumbImg);
        thumb.appendChild(thumbTitle);
        thumbstrip.appendChild(thumb);
        thumbEls.push(thumb);
      });

      new Carousel({
        track: track,
        prevBtn: prevBtn,
        nextBtn: nextBtn,
        thumbs: thumbEls,
        onChange: function (index, previous) {
          var leaving = slideFrames[previous];
          if (leaving) {
            stopVideo(leaving.video, leaving.frame);
          }
        },
      });
    }

    fetch("/api/videos", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("Could not load videos");
        return response.json();
      })
      .then(function (data) {
        init(Array.isArray(data.items) ? data.items : FALLBACK_VIDEOS);
      })
      .catch(function () {
        init(FALLBACK_VIDEOS);
      });
  });
})();
