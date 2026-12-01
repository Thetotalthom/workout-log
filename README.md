# Workout Log (phone-ready version)

A static site, live at https://thetotalthom.github.io/workout-log/. Upload this whole folder to any free static host (GitHub Pages, Netlify, Cloudflare Pages).
It will not work by double-clicking index.html, because the page loads its workout from a file and browsers block that for local files.

## Files
- `index.html`: the page. Reads the workout, saves every keystroke to the phone, Copy for Google Sheets, Auto/Light/Dark toggle.
- `workouts/*.json`: one file per workout day, same shape as Lizzy's `strength-p1-w1-d1.json`.
- `sw.js`, `manifest.webmanifest`, `icon-*`: let the page work offline and be added to the home screen.

## Workouts
All 54 days of Strength Phase 1 (9 weeks) are in `workouts/`, listed in `workouts/index.json`.
Tap the Week · Day pill on the Today screen to switch days. The app remembers the last day you opened.
Exercise names and sets/reps come from the Phase 1 PDF. Cues and notes are written fresh, not copied.

## Adding a workout day
1. Copy an existing file in `workouts/` to a new name and edit it.
2. Add it to `workouts/index.json`. It then shows in the picker and is saved for offline use.

Each workout day keeps its own log on the phone. "Start a fresh log" clears only that day.
Lifts allow 3 to 5 sets. The JSON sets the starting number and the target reps.
