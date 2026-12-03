# Flite — Disc Golf Performance Tracker

*Make every throw count.*

Flite is a mobile-style web app prototype for tracking disc golf rounds and throwing performance without interrupting play. It is a UX/UI design project (Web App One).

## Run it

Open `index.html` in a browser. No build step or server is needed. Data is stored only in the browser (`localStorage`).

## Files

- `index.html` – page shell
- `styles.css` – styles (navy `#001234`, cyan `#1DDDFD`, white `#FAFBFD`)
- `app.js` – app logic and screens

## Features

- **Account:** create account / log in, or explore a demo as Alex
- **Home:** start or resume a round, recent activity, putting goal progress
- **Play:** one big button to start a throw, then mark the landing. The distance saves automatically and the next throw is ready. Retry or enter a distance manually if measuring fails. Putts counted per hole, 18-hole scorecard.
- **Bag:** add and remove discs, with flight numbers and per-disc usage
- **Stats:** overview tiles, score-vs-par chart, areas to improve, round history with side-by-side comparison, putting stats and goals
- **Guides:** beginner and advanced guides
- **Profile:** experience level, sample data, clear data, log out

## Prototype limits

- Distance measuring is simulated. Real GPS or smartwatch tracking is a design concept and is not implemented.
- There is no server or database. Accounts exist only on the device, and passwords are hashed in the browser.
- Sample rounds are generated demo data, not real performance data.
