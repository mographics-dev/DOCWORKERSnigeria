function initNavigation() {
  initMobileMenu();
  initExecutivesDropdown();
  initHeroBadgeRotation();
  initMobileSearch();
}

initNavigation();

function initMobileMenu() {
  var menu = document.getElementById("mobile-menu");
  var openBtn = document.getElementById("mobile-menu-open");
  var closeBtn = document.getElementById("mobile-menu-close");
  if (!menu || !openBtn || !closeBtn) {
    return;
  }

  function open() {
    menu.classList.add("is-open");
    document.body.classList.add("overflow-hidden");
  }

  function close() {
    menu.classList.remove("is-open");
    document.body.classList.remove("overflow-hidden");
  }

  openBtn.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
  menu.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", close);
  });
}

function initExecutivesDropdown() {
  var toggle = document.getElementById("executives-toggle");
  var dropdown = document.getElementById("executives-dropdown");
  if (!toggle || !dropdown) {
    return;
  }

  function close() {
    dropdown.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  }

  toggle.addEventListener("click", function (event) {
    event.preventDefault();
    var isOpen = dropdown.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  document.addEventListener("click", function (event) {
    if (!toggle.contains(event.target) && !dropdown.contains(event.target)) {
      close();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      close();
    }
  });
}

function initHeroBadgeRotation() {
  var badge = document.getElementById("hero-badge");
  if (!badge) {
    return;
  }
  var prefix = document.body.classList.contains("enhance-home") ? "redesign/" : "";
  var images = [
    prefix + "assets/images/hero/justice.png",
    prefix + "assets/images/hero/lashing.jpg",
  ];
  var index = 0;
  setInterval(function () {
    index = (index + 1) % images.length;
    badge.src = images[index];
  }, 5000);
}

function initMobileSearch() {
  var toggle = document.getElementById("mobile-search-toggle");
  var box = document.getElementById("mobile-search-box");
  if (!toggle || !box) {
    return;
  }
  toggle.addEventListener("click", function () {
    box.classList.toggle("hidden");
  });
}
