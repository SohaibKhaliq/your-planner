# Contributing

Thanks for your interest in Your Planner.

## Ground rules

- **Zero dependencies, no build step.** Vanilla HTML/CSS/JS only. If a feature
  seems to need a library, open an issue first.
- **Privacy first.** No accounts, no tracking, no analytics, no network calls
  except the user-configured sync endpoint. Data stays in localStorage.
- **Accessibility.** Keyboard operable, visible focus, labelled controls,
  WCAG AA contrast in both themes, reduced-motion respect.
- **No personal data** in code, seeds, screenshots, or tests.

## Workflow

1. Fork the repository and create a branch.
2. Make your change. Test by opening `index.html` or running
   `python3 -m http.server 8000` in the repo folder.
3. Check the browser console is error-free in every view, test at a mobile
   width, and confirm data survives a reload.
4. Open a pull request describing what changed and how you tested it.

By contributing, you agree your contribution is licensed under GPL-3.0,
the same license as the project.
