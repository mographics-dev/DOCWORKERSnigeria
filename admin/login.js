/* Admin sign-in and first-run password setup. */
(function () {
  "use strict";

  var isSetup = false;

  function $(id) {
    return document.getElementById(id);
  }

  function showMessage(text, isError) {
    var box = $("message");
    box.textContent = text;
    box.hidden = false;
    box.classList.toggle("error", !!isError);
    box.style.animation = "none";
    void box.offsetWidth;
    box.style.animation = "";
  }

  async function api(path, body) {
    var options = { method: body ? "POST" : "GET" };
    if (body) {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(body);
    }
    var response = await fetch(path, options);
    var data;
    try {
      data = await response.json();
    } catch (error) {
      data = {};
    }
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    return data;
  }

  function configureForSetup() {
    isSetup = true;
    $("login-title").textContent = "Set admin password";
    $("login-subtitle").textContent = "Choose a password for the admin portal. It is stored as a hash, not plain text.";
    $("password-label").textContent = "New password";
    $("password").autocomplete = "new-password";
    $("password-hint").hidden = false;
    $("confirm-field").hidden = false;
    $("confirm").required = true;
    $("submit-button").textContent = "Create password and sign in";
  }

  async function init() {
    try {
      var session = await api("/api/session");
      if (session.authenticated) {
        window.location.replace("index.html");
        return;
      }
      if (session.needsSetup) configureForSetup();
    } catch (error) {
      showMessage("Could not reach the server: " + error.message, true);
    }
  }

  $("login-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    var password = $("password").value;
    var confirm = $("confirm").value;

    try {
      if (isSetup) {
        if (password.length < 6) {
          showMessage("Password must be at least 6 characters.", true);
          return;
        }
        if (password !== confirm) {
          showMessage("Passwords do not match.", true);
          return;
        }
        await api("/api/setup", { password: password, confirm: confirm });
      } else {
        await api("/api/login", { password: password });
      }
      window.location.replace("index.html");
    } catch (error) {
      showMessage(error.message, true);
    }
  });

  init();
})();
