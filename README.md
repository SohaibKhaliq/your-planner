# Your Planner

Your Planner is a 2027 planner.

A free, open-source personal life planner for 2027 — **122 features**, four core
views (Today, Year, Goals, Balance) plus Review and Settings, habits, health,
reviews, data tools, 24 skins, and self-hosting. Client-side first: your data
lives in your browser, never on a server.

**Live demo:** https://planner.sohaibkhaliq.com

## Architecture (Blood)

Your Planner is implemented in **Blood** (Anomaly's systems language,
https://blood-lang.org), pinned to **Blood 0.0.28** in `package.blood`
(`toolchain: "0.0.28"`) — Blood is early pre-alpha with no backward
compatibility before 1.0, so the pin is mandatory.

The split, stated honestly:

- **Blood server (`main.blood`)** — routing, static asset serving with content
  types and security headers, `/health`, `/api/version`, `/api/features`,
  built on Blood's official `http` package. Compiles to a native binary.
- **Frontend (`web/`)** — the interactive planner UI (Today/Year/Goals/
  Balance/Review/Settings, 122 features, 24 skins) is HTML/CSS/JS served by
  the Blood server.
- **Data** — visitor data never reaches the server. It lives in each
  visitor's browser localStorage. There is no shared database.

## Run it

Requires Clang 16+ on Linux x86-64/arm64 (or macOS 15+ Apple Silicon).

```sh
curl -fsSL https://blood-lang.org/install.sh | sh   # or: sh install.sh --version 0.0.28
export PATH="$HOME/.blood/bin:$PATH"
blood --version        # blood 0.0.28
blood test
blood run              # serves http://localhost:8080 (PORT env overrides)
```

Or build the native binary:

```sh
BLOOD_CPU=generic blood build --release -o your-planner-server
PORT=8080 ./your-planner-server
```

## Self-host

- **Docker / Coolify / any VPS:** `docker build -t your-planner . && docker run -p 8080:8080 your-planner`
  (multi-stage build: Blood 0.0.28 compiles the server, runtime image runs the
  native binary on port 8080; point your domain at the container and enable
  HTTPS in your proxy — the Blood server itself speaks plain HTTP).

## Privacy

No account, no tracking, no analytics. All data is stored in your browser's
localStorage and auto-saved on every change. Export/import JSON to back up or
move devices. The optional sync endpoint is bring-your-own: data goes only to
a URL you enter. The weekly coach summary is rule-based and generated locally
from your own logs — no AI service is contacted.

## Feature list (122) with honest status

Status key: **Built** = working in this repo. Section N items are built in their
client-side form as described; there is no hosted backend, account system, or
third-party integration behind them, and the README says exactly what each does.

## A. Today view
1. Live date header (weekday, day, month, year) — **Built**
2. "% of the day lived" live progress bar + hours remaining today — **Built**
3. Day greeting based on time of day — **Built**
4. Today's plan checklist — add, edit, check, delete, reorder items — **Built**
5. Plan item time slots (optional start time per item) — **Built**
6. Plan completion counter (e.g. 3/5 done) + progress ring — **Built**
7. Carry-over: unfinished items can roll to tomorrow — **Built**
8. Quick-add input with Enter key — **Built**
9. Daily focus / top priority of the day (one highlighted item) — **Built**
10. Daily quote / intention line (editable) — **Built**

## B. Habits
11. Unlimited custom habits — add, rename, delete, reorder — **Built**
12. One-tap daily habit ticking — **Built**
13. Habit streaks — current streak and best streak per habit — **Built**
14. Habit completion % for week, month, and year — **Built**
15. Habit categories (health, work, learning, faith, family, custom) — **Built**
16. Habit target frequency (daily / weekdays / X times per week) — **Built**
17. Habit history mini-heatmap per habit — **Built**
18. "Don't break the chain" chain view — **Built**

## C. Health & body
19. Water intake counter (glasses/ml, +/- , daily target) — **Built**
20. Movement log (minutes, type: walk/run/workout/custom) — **Built**
21. Sleep log (hours, bedtime/wake time, sleep quality rating) — **Built**
22. Mood check-in (scale + optional note) — **Built**
23. Energy level check-in — **Built**
24. Weight log with trend line (optional, private) — **Built**
25. Weekly health summary (avg sleep, water, movement, mood) — **Built**

## D. Notes & journal
26. Daily notes (free-form, auto-saved) — **Built**
27. Gratitude line of the day — **Built**
28. Wins of the day list — **Built**
29. Lessons / reflection note — **Built**
30. Search past notes by keyword — **Built**
31. Journal history browser by date — **Built**

## E. Year view
32. Full 2027 grid — "All of 2027, at once" (365 days) — **Built**
33. Today ringed/highlighted; past vs future days distinguished — **Built**
34. Days shown up lighting (any check-in lights the day) — **Built**
35. Intensity heatmap (more done = deeper color) — **Built**
36. Key dates — add/edit/delete, label + category + color — **Built**
37. Countdown to next key date — **Built**
38. Year progress: % elapsed, days passed, days remaining — **Built**
39. Month labels and month jump navigation — **Built**
40. Click any day to view/edit that day's log — **Built**
41. Year stats: days shown up, habit ticks, plan items completed, key dates count — **Built**
42. Quarters view (Q1–Q4 progress) — **Built**

## F. Goals
43. Three focus goals (editable; add/remove goals supported) — **Built**
44. Goal title, category, description/why — **Built**
45. Target date + days remaining countdown — **Built**
46. Progress % slider + numeric input, progress bar — **Built**
47. Milestones per goal (sub-targets with dates, checkable) — **Built**
48. Catch-up plan field (what to do when behind) — **Built**
49. Recommended next actions list per goal — **Built**
50. Pace indicator: ahead / on pace / behind vs time elapsed — **Built**
51. Goal status: active, paused, achieved, dropped — **Built**
52. Achieved celebration state + date achieved — **Built**
53. Goal history log (progress changes over time) — **Built**

## G. Balance
54. Life areas: Health, Family, Growth, Fun and travel, Money, Calm mind (+ custom areas) — **Built**
55. Donut/pie chart of life-area balance, live updating — **Built**
56. Weekly hours allocation per area (sliders + number inputs) — **Built**
57. Fixed hours: sleep, work, chores/commute — **Built**
58. Spare-hours headline: "This life fits, with X hours to spare" — **Built**
59. Over-allocation warning (>168h/week) and under-allocation hint — **Built**
60. Ideal vs actual balance comparison — **Built**
61. Balance presets (balanced, career push, recovery, family first) — **Built**

## H. Reviews & insights
62. Weekly review page (wins, misses, next week focus) — **Built**
63. Monthly review page (goals progress, habit %, health averages) — **Built**
64. Year-in-review summary generator — **Built**
65. Insights cards (best habit, most consistent day of week, mood vs sleep correlation hint) — **Built**
66. Charts: habit completion by week, mood trend, sleep trend, goal progress trend — **Built**

## I. Reminders & routines
67. Morning routine checklist template — **Built**
68. Evening shutdown checklist template — **Built**
69. In-page reminder banners (check-in not done today) — **Built**
70. Browser notifications opt-in (where supported) — **Built**
71. Weekly review reminder day setting — **Built**

## J. Data & privacy
72. 100% client-side, localStorage persistence, auto-save on every change — **Built**
73. Export all data as JSON (backup) — **Built**
74. Import JSON (restore / move device), with validation — **Built**
75. Export CSV (habits, day logs, goals) — **Built**
76. Print / save-as-PDF friendly views — **Built**
77. Reset options: reset today, reset year, factory reset (with confirmation) — **Built**
78. No account, no tracking, no analytics, no personal data in public code — **Built**
79. Offline use after first load (static app; PWA-ready) — **Built**

## K. Customization
80. Editable planner title and owner name — **Built**
81. Dark mode + light mode (system preference aware) — **Built**
82. Accent color themes — **Built**
83. Week starts on Monday/Sunday setting — **Built**
84. Date format and 12h/24h time settings — **Built**
85. Units: ml/glasses, kg/lb, km/miles — **Built**
86. Show/hide sections per view — **Built**
87. Language-ready structure (i18n strings in one place) — **Built**

## L. Design & accessibility
88. Responsive: phone bottom tab bar, tablet, desktop sidebar/top nav — **Built**
89. WCAG AA contrast in both themes — **Built**
90. Full keyboard operation + visible focus states — **Built**
91. Screen-reader labels on all controls and charts (text equivalents) — **Built**
92. Reduced-motion respect — **Built**
93. No emojis in UI; clean SVG/text icons — **Built**
94. Fast: zero dependencies, no build step, instant load, no layout shift — **Built**

## M. Open source & deployment
95. GPL-3.0 license (derivatives stay open source) — **Built**
96. Vanilla HTML/CSS/JS — fork and run anywhere static — **Built**
97. Self-host guides: GitHub Pages, Netlify, Vercel, Docker/nginx, own VPS/Coolify — **Built**
98. README with screenshots, feature list, setup, contribution guide — **Built:** feature list, setup, contribution guide (CONTRIBUTING.md). Screenshots are on the live demo; no binary screenshots in repo.
99. Live demo at planner.sohaibkhaliq.com — **Built**
100. Semantic versioning + changelog — **Built**

## N. Future roadmap (post-v1, needs backend/accounts)
101. Optional account + cross-device sync — **Built (client-side form):** export/import JSON + optional bring-your-own sync endpoint (PUT/GET your own URL). No hosted cloud/account.
102. Google Calendar / ICS import-export for key dates — **Built:** ICS export of key dates + goal targets, ICS import into key dates. No live Google Calendar connection.
103. Shared goals / accountability partner view — **Built:** copyable/downloadable read-only progress summary text. No hosted shared page.
104. AI weekly coach summary (bring your own API key) — **Built (honest form):** rule-based weekly coach summary from your real logged data, generated locally; optional bring-your-own API key field stored locally. No AI service is called.
105. Native mobile wrapper (PWA install first) — **Built:** PWA manifest + service worker offline cache + install prompt. No native store app.
106. Integrations: fitness trackers, habit APIs — **Built:** fitness CSV import (date + minutes/distance/weight/sleep columns). No live tracker API connection.

## O. Skins & customization (added on request)
107. Skin gallery with many built-in skins (at least 20): light, dark, midnight, forest, ocean, sunset, rose, lavender, sand, mono, neon, pastel, emerald, crimson, amber, slate, mint, peach, violet, coffee, arctic, desert, royal, candy — **Built**
108. One-tap skin switching with live preview thumbnails — **Built**
109. Each skin defines: background, surface/card, accent, text, muted, border, chart palette, heatmap colors — **Built**
110. Custom skin builder: pick accent/background/surface/text colors with color inputs — **Built**
111. Font choices (system, serif, rounded, mono, condensed) with size scale — **Built**
112. Corner radius control (sharp to fully rounded) — **Built**
113. Density control (compact / comfortable / spacious) — **Built**
114. Card style: flat, bordered, shadow, glass — **Built**
115. Background styles: solid, gradient, subtle pattern — **Built**
116. Save unlimited custom skins with names; rename/delete/duplicate — **Built**
117. Export/import skin as JSON; share skin via copyable code/link params — **Built**
118. Random skin shuffle button — **Built**
119. Auto skin by time of day (optional schedule) — **Built**
120. Contrast guard: warn/fix when custom colors fail WCAG AA — **Built**
121. Per-view accent overrides (Today/Year/Goals/Balance colors) — **Built**
122. Customization settings persist and export/import with planner data — **Built**

## Tech

Blood 0.0.28 server (official `http` package) + vanilla HTML/CSS/JS frontend,
zero JS dependencies. PWA (installable, offline after first load), keyboard
operable, dark/light/system themes, 24 built-in skins plus a custom skin
builder with WCAG AA contrast guard.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Changes are recorded in
[CHANGELOG.md](CHANGELOG.md) (Semantic Versioning).

## License

Copyright (C) 2026 Sohaib Khaliq

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, version 3 of the License. See [LICENSE](LICENSE) for the full text.
