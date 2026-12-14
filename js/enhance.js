/* Shared interactivity layer.
   Adds: smooth anchor scrolling, reading progress, back-to-top, lazy image
   loading, safer external links, gallery lightbox, form acknowledgement, and
   homepage-only scroll reveal. Does not modify existing content or media. */
(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function injectProgress() {
    var bar = document.createElement("div");
    bar.className = "dw-progress";
    document.body.appendChild(bar);

    function update() {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var pct = max > 0 ? (window.pageYOffset / max) * 100 : 0;
      bar.style.width = Math.min(100, Math.max(0, pct)) + "%";
    }

    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  function addBackToTop() {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dw-to-top";
    btn.setAttribute("aria-label", "Back to top");
    btn.textContent = "\u2191";
    document.body.appendChild(btn);

    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    function toggle() {
      if (window.pageYOffset > 320) {
        btn.classList.add("is-visible");
      } else {
        btn.classList.remove("is-visible");
      }
    }

    window.addEventListener("scroll", toggle, { passive: true });
    toggle();
  }

  function initSmoothAnchors() {
    document.addEventListener("click", function (event) {
      var link = event.target.closest ? event.target.closest('a[href^="#"]') : null;
      if (!link) return;

      var id = link.getAttribute("href");
      if (!id || id.length <= 1) return;

      var target = document.querySelector(id);
      if (!target) return;

      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });

      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", id);
      }
    });
  }

  function initLazyImages() {
    var images = document.querySelectorAll("img:not([loading])");
    for (var i = 2; i < images.length; i += 1) {
      images[i].setAttribute("loading", "lazy");
    }
  }

  function secureExternalLinks() {
    var links = document.querySelectorAll('a[target="_blank"]');
    Array.prototype.forEach.call(links, function (link) {
      var rel = link.getAttribute("rel") || "";
      if (rel.indexOf("noopener") === -1) {
        link.setAttribute("rel", (rel + " noopener noreferrer").trim());
      }
    });
  }

  function buildLightbox() {
    var box = document.createElement("div");
    box.className = "dw-lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");

    var img = document.createElement("img");
    var close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Close image");
    close.textContent = "\u00d7";

    box.appendChild(img);
    box.appendChild(close);
    document.body.appendChild(box);

    function closeBox() {
      box.classList.remove("is-open");
      img.removeAttribute("src");
    }

    close.addEventListener("click", closeBox);
    box.addEventListener("click", function (event) {
      if (event.target === box) closeBox();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeBox();
    });

    return function open(src, alt) {
      img.src = src;
      img.alt = alt || "";
      box.classList.add("is-open");
    };
  }

  function initGalleryLightbox() {
    var open = null;
    var candidates = document.querySelectorAll("img");

    Array.prototype.forEach.call(candidates, function (image) {
      if (image.closest("header") || image.closest("footer")) return;
      if (image.closest(".dw-lightbox")) return;
      var src = image.getAttribute("src") || "";
      if (!/\.(jpe?g|png|webp)(\?|$)/i.test(src)) return;

      image.style.cursor = "zoom-in";
      image.addEventListener("click", function (event) {
        if (!open) open = buildLightbox();
        event.preventDefault();
        open(image.currentSrc || image.src, image.alt);
      });
    });
  }

  function initForms() {
    var forms = document.querySelectorAll("form");
    Array.prototype.forEach.call(forms, function (form) {
      var action = form.getAttribute("action") || "";
      if (action && action !== "/action_page.php") return;

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var note = form.querySelector(".dw-form-note");
        if (!note) {
          note = document.createElement("p");
          note.className = "dw-form-note";
          form.appendChild(note);
        }
        note.textContent = "Thank you. Your message has been noted.";
      });
    });
  }

  function initHomepageReveal() {
    if (!document.body.classList.contains("enhance-home")) return;
    if (!("IntersectionObserver" in window)) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var skipRoot = document.getElementById("home");
    var selector = ".enhance-home section > div, .enhance-home article, .enhance-home .rounded-card, .enhance-home .grid > div";
    var elements = document.querySelectorAll(selector);
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    Array.prototype.forEach.call(elements, function (el) {
      if (skipRoot && skipRoot.contains(el)) return;
      if (el.closest("#mobile-menu")) return;
      el.classList.add("dw-reveal");
      observer.observe(el);
    });
  }

  function addLiftToCards() {
    if (document.body.classList.contains("enhance-home")) return;
    var cards = document.querySelectorAll(".card, article, .u-section-1, .u-container-layout");
    Array.prototype.forEach.call(cards, function (card) {
      card.classList.add("dw-lift");
    });
  }

  ready(function () {
    injectProgress();
    addBackToTop();
    initSmoothAnchors();
    initLazyImages();
    secureExternalLinks();
    initGalleryLightbox();
    initForms();
    addLiftToCards();
    initHomepageReveal();
  });
})();
