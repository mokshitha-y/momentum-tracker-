# Momentum

Momentum is a modern productivity web app for planning missions, tracking habits, running focus sprints, and managing progress with a clean SaaS-style interface.

## Features

- Mission management with smart scoring and prioritization
- Backlog views: Active, Completed, and All
- Habit tracker with daily streak tracking
- Focus sprint timer with quick duration controls (`+15m`, `+30m`, `+1h`)
- XP, levels, and progress analytics
- Custom achievements (create, edit, delete, auto-progress)
- Demo mode (`Start Demo` / `Stop Demo`)
- Email + password local authentication (per-user local workspace)
- Dark/light theme toggle

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript (no framework)
- LocalStorage for persistence

## Run Locally

From the project directory:

```bash
python3 -m http.server 8080
```

Then open:

http://localhost:8080

## Project Structure

- `index.html` - app and landing page markup
- `styles.css` - full UI styling and theme system
- `app.js` - state, auth flow, mission/habit/timer logic
- `manifest.json` - PWA metadata
- `sw.js` - basic service worker caching

## Notes

- Authentication is local-only (browser/device based), intended for demo/portfolio use.
- User data is isolated per signed-in email in local storage.
- For production multi-device auth, integrate a backend auth provider (e.g. Supabase/Firebase/Auth0).


