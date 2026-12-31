/* Your Planner admin dashboard — GPL-3.0. Metadata only, no planner content. */
(function () {
  "use strict";
  var page = 1, total = 0, perPage = 25;
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ "X-Your-Planner": "1", "Content-Type": "application/json" }, opts.headers || {});
    opts.credentials = "same-origin";
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.message || ("Request failed (" + r.status + ")"));
        return j;
      });
    });
  }
  function fmtBytes(n) {
    if (!n) return "0 B";
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    return (n / 1048576).toFixed(2) + " MB";
  }
  function fmtUptime(s) {
    if (s < 60) return s + "s";
    if (s < 3600) return Math.floor(s / 60) + "m";
    if (s < 86400) return Math.floor(s / 3600) + "h " + Math.floor((s % 3600) / 60) + "m";
    return Math.floor(s / 86400) + "d " + Math.floor((s % 86400) / 3600) + "h";
  }
  function fail(err) {
    $("admin-error").textContent = err.message + " — sign in on the planner first, with an admin email (ADMIN_EMAILS).";
  }
  function loadStats() {
    return api("/api/admin/stats").then(function (s) {
      var cards = [
        [s.users_total, "Users total"], [s.users_verified, "Email verified"],
        [s.new_7d, "New (7 days)"], [s.new_30d, "New (30 days)"],
        [s.active_sessions, "Active sessions"], [s.users_disabled, "Disabled"],
        [fmtBytes(s.states_bytes), "Planner data (" + s.states_count + " states)"]
      ];
      $("stats").innerHTML = cards.map(function (c) {
        return '<div class="stat-card"><b>' + esc(c[0]) + "</b><span>" + esc(c[1]) + "</span></div>";
      }).join("");
      $("health").innerHTML =
        "Version <b>" + esc(s.version) + "</b> · Blood <b>" + esc(s.blood) + "</b> · Database <b>" +
        (s.db ? "connected" : "down") + "</b> · SMTP <b>" + (s.smtp_configured ? "configured" : "not configured") +
        "</b> · Uptime <b>" + esc(fmtUptime(s.uptime_seconds || 0)) + "</b>";
    });
  }
  function loadUsers() {
    var q = encodeURIComponent($("search").value.trim());
    return api("/api/admin/users?q=" + q + "&page=" + page).then(function (r) {
      total = r.total; perPage = r.per_page;
      if (!r.users.length) {
        $("users-body").innerHTML = '<tr><td colspan="6" class="muted">No users found.</td></tr>';
      } else {
        $("users-body").innerHTML = r.users.map(function (u) {
          var status = (u.verified ? '<span class="badge ok">verified</span>' : '<span class="badge bad">unverified</span>') +
            (u.disabled ? ' <span class="badge bad">disabled</span>' : "") +
            (u.role === "admin" ? ' <span class="badge ok">admin</span>' : "");
          return "<tr><td><b>" + esc(u.display_name || "—") + "</b><br><span class=\"muted\">" + esc(u.email) +
            " · #" + u.id + "</span></td><td>" + status + "</td><td>" + esc(u.created_at) + "</td><td>" +
            fmtBytes(u.state_bytes) + "</td><td>" + u.sessions + '</td><td><div class="row-actions">' +
            (u.disabled
              ? '<button data-act="enable" data-id="' + u.id + '">Enable</button>'
              : '<button data-act="disable" data-id="' + u.id + '">Disable</button>') +
            '<button data-act="reset" data-id="' + u.id + '">Reset email</button>' +
            (u.verified ? "" : '<button data-act="verify" data-id="' + u.id + '">Mark verified</button>') +
            '<button data-act="delete" data-id="' + u.id + '">Delete</button>' +
            "</div></td></tr>";
        }).join("");
      }
      var pages = Math.max(1, Math.ceil(total / perPage));
      $("page-info").textContent = total + " users · page " + page + " of " + pages;
      $("prev-btn").disabled = page <= 1;
      $("next-btn").disabled = page >= pages;
    });
  }
  function loadAudit() {
    return api("/api/admin/audit").then(function (r) {
      $("audit-body").innerHTML = r.audit.length ? r.audit.map(function (a) {
        return "<tr><td>" + esc(a.created_at) + "</td><td>" + esc(a.admin_email) + "</td><td>" +
          esc(a.action) + "</td><td>" + esc(a.target) + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="muted">No admin actions yet.</td></tr>';
    });
  }
  function loadAll() {
    $("admin-error").textContent = "";
    api("/api/auth/me").then(function (r) {
      $("admin-who").textContent = "Signed in as " + r.user.email + " (" + r.user.role + ")";
    }).catch(function () { $("admin-who").textContent = "Not signed in."; });
    loadStats().then(loadUsers).then(loadAudit).catch(fail);
  }
  $("users-body").addEventListener("click", function (e) {
    var btn = e.target.closest("button[data-act]");
    if (!btn) return;
    var act = btn.getAttribute("data-act"), id = Number(btn.getAttribute("data-id"));
    if (act === "delete" && !window.confirm("Delete this user and their planner data permanently?")) return;
    if (act === "disable" && !window.confirm("Disable this user? Their sessions end immediately.")) return;
    btn.disabled = true;
    api("/api/admin/users/action", { method: "POST", body: JSON.stringify({ id: id, action: act }) })
      .then(loadAll).catch(function (err) { btn.disabled = false; fail(err); });
  });
  $("search-btn").addEventListener("click", function () { page = 1; loadUsers().catch(fail); });
  $("search").addEventListener("keydown", function (e) { if (e.key === "Enter") { page = 1; loadUsers().catch(fail); } });
  $("prev-btn").addEventListener("click", function () { if (page > 1) { page--; loadUsers().catch(fail); } });
  $("next-btn").addEventListener("click", function () { page++; loadUsers().catch(fail); });
  $("refresh-btn").addEventListener("click", loadAll);
  loadAll();
})();
