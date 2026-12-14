/* News admin: manages data/news.json and news/images through the local API. */
(function () {
  "use strict";

  var state = { items: [], videos: [], images: [], editingId: null };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showMessage(text, isError) {
    var box = $("message");
    box.textContent = text;
    box.hidden = false;
    box.classList.toggle("error", !!isError);
    // Restart the entrance animation if a second message arrives quickly.
    box.style.animation = "none";
    void box.offsetWidth;
    box.style.animation = "";
  }

  async function api(path, options) {
    options = options || {};
    if (options.body && typeof options.body !== "string") {
      options.headers = Object.assign(
        { "Content-Type": "application/json" },
        options.headers || {}
      );
      options.body = JSON.stringify(options.body);
    }

    var response = await fetch(path, options);
    var data;
    try {
      data = await response.json();
    } catch (error) {
      data = {};
    }
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    return data;
  }

  async function refresh() {
    var results = await Promise.all([
      api("/api/news"),
      api("/api/videos"),
      api("/api/images"),
    ]);
    state.items = results[0].items || [];
    state.videos = results[1].items || [];
    state.images = results[2].images || [];
    renderRows();
    renderVideoRows();
    renderImageOptions();
    renderPictures();
  }

  function renderRows() {
    var tbody = $("news-rows");
    if (!state.items.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty">No news yet. Click “Add news” to create one.</td></tr>';
      return;
    }

    tbody.innerHTML = state.items
      .map(function (item, index) {
        var id = escapeHtml(item.id);
        var thumb = item.image
          ? '<img src="../' + escapeHtml(item.image) + '" alt="">'
          : '<span class="size">No image</span>';
        var featured = item.featured !== false;

        return (
          '<tr style="--i:' + index + '">' +
          '<td class="thumb">' + thumb + "</td>" +
          '<td class="title">' + escapeHtml(item.title) + "</td>" +
          "<td>" + escapeHtml(item.date) + "</td>" +
          '<td><span class="badge ' + (featured ? "on" : "off") + '">' + (featured ? "Yes" : "No") + "</span></td>" +
          '<td class="actions">' +
          '<button type="button" class="btn small" data-action="edit" data-id="' + id + '">Edit</button>' +
          '<button type="button" class="btn small" data-action="preview" data-id="' + id + '">Preview</button>' +
          '<button type="button" class="btn small danger" data-action="delete" data-id="' + id + '">Delete</button>' +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function renderVideoRows() {
    var tbody = $("video-rows");
    if (!state.videos.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty">No videos yet. Click “Add video” to create one.</td></tr>';
      return;
    }

    tbody.innerHTML = state.videos
      .map(function (video, index) {
        var id = escapeHtml(video.id);
        var thumb = video.id
          ? '<img src="https://img.youtube.com/vi/' + id + '/mqdefault.jpg" alt="">'
          : '<span class="size">No thumbnail</span>';

        return (
          '<tr style="--i:' + index + '">' +
          '<td class="thumb">' + thumb + "</td>" +
          '<td class="title">' + escapeHtml(video.title) + "</td>" +
          "<td class=\"size\">" + id + "</td>" +
          '<td class="actions">' +
          '<button type="button" class="btn small" data-video-action="preview" data-id="' + id + '">Watch</button>' +
          '<button type="button" class="btn small danger" data-video-action="delete" data-id="' + id + '">Delete</button>' +
          "</td></tr>"
        );
      })
      .join("");
  }

  function updatePreview() {
    var value = $("image").value;
    $("image-preview").style.backgroundImage = value ? 'url("../' + value + '")' : "none";
  }

  function renderImageOptions() {
    var select = $("image");
    var current = select.value;
    var options = ['<option value="">No picture</option>'];

    state.images.forEach(function (image) {
      options.push(
        '<option value="' + escapeHtml(image.path) + '">' + escapeHtml(image.name) + "</option>"
      );
    });

    select.innerHTML = options.join("");
    select.value = current && state.images.some(function (image) {
      return image.path === current;
    }) ? current : "";
    updatePreview();
  }

  function renderPictures() {
    var grid = $("picture-grid");
    if (!state.images.length) {
      grid.innerHTML = '<p class="empty">No pictures uploaded yet.</p>';
      return;
    }

    grid.innerHTML = state.images
      .map(function (image, index) {
        return (
          '<div class="picture-card" style="--i:' + index + '">' +
          '<img src="../' + escapeHtml(image.path) + '" alt="">' +
          '<div class="info">' +
          '<div class="name">' + escapeHtml(image.name) + "</div>" +
          '<div class="size">' + Math.max(1, Math.ceil(image.size / 1024)) + " KB</div>" +
          '<div class="actions">' +
          '<button type="button" class="btn small" data-pic-action="use" data-name="' + escapeHtml(image.name) +
          '" data-path="' + escapeHtml(image.path) + '">Use in news</button>' +
          '<button type="button" class="btn small danger" data-pic-action="delete" data-name="' + escapeHtml(image.name) +
          '">Delete</button>' +
          "</div></div></div>"
        );
      })
      .join("");
  }

  function applyForm(values) {
    $("title").value = values.title || "";
    $("date").value = values.date || "";
    $("featured").checked = !!values.featured;
    $("excerpt").value = values.excerpt || "";
    $("body").value = values.body || "";
    renderImageOptions();
    $("image").value = values.image || "";
    updatePreview();
  }

  function captureForm() {
    return {
      title: $("title").value.trim(),
      date: $("date").value.trim(),
      featured: $("featured").checked,
      image: $("image").value,
      excerpt: $("excerpt").value.trim(),
      body: $("body").value.trim(),
    };
  }

  function openForm(item) {
    state.editingId = item ? item.id : null;
    var today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    applyForm(
      item
        ? {
            title: item.title,
            date: item.date,
            featured: item.featured !== false,
            image: item.image,
            excerpt: item.excerpt,
            body: item.body,
          }
        : { date: today, featured: true }
    );

    $("news-form").hidden = false;
    $("news-form").scrollIntoView({ behavior: "smooth", block: "start" });
    $("title").focus();
  }

  function closeForm() {
    $("news-form").hidden = true;
    state.editingId = null;
  }

  async function saveForm(event) {
    event.preventDefault();
    var values = captureForm();
    if (!values.title) {
      showMessage("Please enter a title.", true);
      return;
    }

    var parsed = new Date(values.date);
    values.isoDate = Number.isNaN(parsed.getTime())
      ? new Date().toISOString().slice(0, 10)
      : parsed.toISOString().slice(0, 10);

    var now = new Date().toISOString();
    var item;

    if (state.editingId) {
      item = state.items.find(function (entry) {
        return entry.id === state.editingId;
      });
      if (!item) return;
      Object.assign(item, values, { updatedAt: now });
    } else {
      item = Object.assign(
        {
          id: "news-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
          createdAt: now,
          updatedAt: now,
        },
        values
      );
      state.items.unshift(item);
    }

    try {
      await api("/api/news", { method: "PUT", body: { version: 1, items: state.items } });
      closeForm();
      await refresh();
      showMessage("News saved. It is now live on the website.");
    } catch (error) {
      showMessage(error.message, true);
    }
  }

  async function deleteNews(id) {
    var item = state.items.find(function (entry) {
      return entry.id === id;
    });
    if (!item) return;
    if (!window.confirm(`Delete “${item.title}”? This cannot be undone.`)) return;

    var remaining = state.items.filter(function (entry) {
      return entry.id !== id;
    });

    try {
      await api("/api/news", { method: "PUT", body: { version: 1, items: remaining } });
      if (state.editingId === id) closeForm();
      await refresh();
      showMessage("News deleted.");
    } catch (error) {
      showMessage(error.message, true);
    }
  }

  function preview(item) {
    window.open(
      "../news-item.html?id=" + encodeURIComponent(item.id) + "&preview=1",
      "_blank",
      "noopener"
    );
  }

  function extractVideoId(value) {
    var text = String(value || "").trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;

    var url = null;
    try {
      url = new URL(text);
    } catch (error) {
      url = null;
    }

    if (url) {
      var host = url.hostname.replace(/^www\./i, "").toLowerCase();
      var id = "";

      if (host === "youtu.be") {
        id = url.pathname.split("/").filter(Boolean)[0] || "";
      } else if (
        host === "youtube.com" ||
        host === "m.youtube.com" ||
        host === "youtube-nocookie.com"
      ) {
        id = url.searchParams.get("v") || "";
        if (!id) {
          var parts = url.pathname.split("/").filter(Boolean);
          if (["embed", "v", "shorts", "live"].indexOf(parts[0]) !== -1) {
            id = parts[1] || "";
          }
        }
      }

      if (/^[A-Za-z0-9_-]{11}$/.test(id)) return id;
    }

    var match = text.match(
      /(?:v=|youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/i
    );
    return match ? match[1] : null;
  }

  function openVideoForm() {
    $("video-form").hidden = false;
    $("video-form").reset();
    $("video-form").scrollIntoView({ behavior: "smooth", block: "start" });
    $("video-title").focus();
  }

  function closeVideoForm() {
    $("video-form").hidden = true;
    $("video-form").reset();
  }

  async function addVideo(event) {
    event.preventDefault();
    var title = $("video-title").value.trim();
    var id = extractVideoId($("video-url").value);

    if (!title) {
      showMessage("Please enter a video title.", true);
      return;
    }
    if (!id) {
      showMessage("Please enter a valid YouTube link or video ID.", true);
      return;
    }
    if (state.videos.some(function (video) {
      return video.id === id;
    })) {
      showMessage("That video is already in the carousel.", true);
      return;
    }

    var now = new Date().toISOString();
    var previous = state.videos;
    var next = [{ id: id, title: title, createdAt: now, updatedAt: now }].concat(previous);
    state.videos = next;

    try {
      await api("/api/videos", {
        method: "PUT",
        body: { version: 1, items: next },
      });
      closeVideoForm();
      await refresh();
      showMessage("Video added. It is now live on the website.");
    } catch (error) {
      state.videos = previous;
      showMessage(error.message, true);
    }
  }

  async function deleteVideo(id) {
    var video = state.videos.find(function (entry) {
      return entry.id === id;
    });
    if (!video) return;
    if (!window.confirm('Delete “' + video.title + '”? This cannot be undone.')) return;

    var previous = state.videos;
    var remaining = previous.filter(function (entry) {
      return entry.id !== id;
    });
    state.videos = remaining;

    try {
      await api("/api/videos", {
        method: "PUT",
        body: { version: 1, items: remaining },
      });
      await refresh();
      showMessage("Video deleted.");
    } catch (error) {
      state.videos = previous;
      showMessage(error.message, true);
    }
  }

  function previewVideo(video) {
    window.open(
      "https://www.youtube.com/watch?v=" + encodeURIComponent(video.id),
      "_blank",
      "noopener"
    );
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(reader.result);
      };
      reader.onerror = function () {
        reject(new Error("Could not read that file"));
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadPicture(file) {
    var dataUrl = await readFile(file);
    return api("/api/images", {
      method: "POST",
      body: { name: file.name, data: dataUrl },
    });
  }

  function switchTab(name) {
    document.querySelectorAll(".tab").forEach(function (tab) {
      tab.classList.toggle("active", tab.getAttribute("data-tab") === name);
    });
    $("panel-news").hidden = name !== "news";
    $("panel-videos").hidden = name !== "videos";
    $("panel-pictures").hidden = name !== "pictures";
    $("page-title").textContent =
      name === "news" ? "News & Events" : name === "videos" ? "Videos" : "Picture Library";
  }

  function wireEvents() {
    document.querySelectorAll(".tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        switchTab(tab.getAttribute("data-tab"));
      });
    });

    function closePasswordModal() {
      $("password-modal").hidden = true;
      $("password-form").reset();
    }

    $("change-password").addEventListener("click", function () {
      $("password-modal").hidden = false;
      $("current-password").focus();
    });

    $("cancel-password").addEventListener("click", closePasswordModal);
    document.querySelector("[data-close-password]").addEventListener("click", closePasswordModal);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !$("password-modal").hidden) closePasswordModal();
    });

    $("password-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var next = $("new-password").value;
      if (next.length < 6) {
        showMessage("New password must be at least 6 characters.", true);
        return;
      }
      if (next !== $("new-confirm").value) {
        showMessage("New passwords do not match.", true);
        return;
      }

      try {
        await api("/api/password", {
          method: "POST",
          body: {
            currentPassword: $("current-password").value,
            newPassword: next,
            confirm: $("new-confirm").value,
          },
        });
        closePasswordModal();
        showMessage("Admin password updated.");
      } catch (error) {
        showMessage(error.message, true);
      }
    });

    $("sign-out").addEventListener("click", async function () {
      try {
        await api("/api/logout", { method: "POST" });
      } catch (error) {
        // Still return to the sign-in page if the server is unavailable.
      }
      window.location.replace("login.html");
    });

    $("add-video").addEventListener("click", function () {
      switchTab("videos");
      openVideoForm();
    });

    $("cancel-video-form").addEventListener("click", closeVideoForm);
    $("video-form").addEventListener("submit", addVideo);

    $("video-rows").addEventListener("click", function (event) {
      var button = event.target.closest("button[data-video-action]");
      if (!button) return;
      var video = state.videos.find(function (entry) {
        return entry.id === button.getAttribute("data-id");
      });
      if (!video) return;

      var action = button.getAttribute("data-video-action");
      if (action === "preview") previewVideo(video);
      else if (action === "delete") deleteVideo(video.id);
    });

    $("add-news").addEventListener("click", function () {
      switchTab("news");
      openForm(null);
    });

    $("cancel-form").addEventListener("click", closeForm);
    $("news-form").addEventListener("submit", saveForm);
    $("image").addEventListener("change", updatePreview);

    $("news-rows").addEventListener("click", function (event) {
      var button = event.target.closest("button[data-action]");
      if (!button) return;
      var item = state.items.find(function (entry) {
        return entry.id === button.getAttribute("data-id");
      });
      if (!item) return;

      var action = button.getAttribute("data-action");
      if (action === "edit") openForm(item);
      else if (action === "preview") preview(item);
      else if (action === "delete") deleteNews(item.id);
    });

    $("inline-upload").addEventListener("click", async function () {
      var file = $("inline-file").files[0];
      if (!file) {
        showMessage("Choose an image first.", true);
        return;
      }

      var previous = captureForm();
      try {
        var uploaded = await uploadPicture(file);
        await refresh();
        $("news-form").hidden = false;
        previous.image = uploaded.path;
        applyForm(previous);
        $("inline-file").value = "";
        showMessage("Picture uploaded and selected.");
      } catch (error) {
        showMessage(error.message, true);
      }
    });

    $("upload-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var file = $("upload-file").files[0];
      if (!file) return;

      try {
        var uploaded = await uploadPicture(file);
        $("upload-file").value = "";
        await refresh();
        showMessage(`Uploaded ${uploaded.name}`);
      } catch (error) {
        showMessage(error.message, true);
      }
    });

    $("picture-grid").addEventListener("click", async function (event) {
      var button = event.target.closest("button[data-pic-action]");
      if (!button) return;

      var action = button.getAttribute("data-pic-action");
      var name = button.getAttribute("data-name");

      if (action === "use") {
        switchTab("news");
        if ($("news-form").hidden) openForm(null);
        $("image").value = button.getAttribute("data-path");
        updatePreview();
        $("news-form").scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      if (action === "delete") {
        if (!window.confirm(`Delete the picture “${name}”?`)) return;
        try {
          await api("/api/images?name=" + encodeURIComponent(name), { method: "DELETE" });
          await refresh();
          showMessage("Picture deleted. It was also removed from any news item using it.");
        } catch (error) {
          showMessage(error.message, true);
        }
      }
    });
  }

  wireEvents();
  refresh().catch(function (error) {
    showMessage("Could not load data: " + error.message, true);
  });
})();
