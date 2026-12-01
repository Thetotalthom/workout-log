# Workout Log (phone-ready version)

A static site, live at https://thetotalthom.github.io/workout-log/. Upload this whole folder to any free static host (GitHub Pages, Netlify, Cloudflare Pages).
It will not work by double-clicking index.html, because the page loads its workout from a file and browsers block that for local files.

## Files
- `index.html`: the page. Reads the workout, saves every keystroke to the phone, Copy for Google Sheets, Auto/Light/Dark toggle.
- `workouts/*.json`: one file per workout day, same shape as Lizzy's `strength-p1-w1-d1.json`.
- `sw.js`, `manifest.webmanifest`, `icon-*`: let the page work offline and be added to the home screen.

## Adding a workout day
1. Copy `workouts/strength-p1-w1-d1.json` to a new name, for example `workouts/strength-p1-w1-d2.json`, and edit it.
2. Open it at `https://<your-site>/?w=strength-p1-w1-d2`.
3. Add the file name to the `CORE` list in `sw.js` so it works offline too.

Each workout day keeps its own log on the phone. "Start a fresh log" clears only that day.
Lifts allow 3 to 5 sets. The JSON sets the starting number and the target reps.
