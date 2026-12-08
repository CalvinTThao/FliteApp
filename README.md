# Flite — Disc Golf Performance Tracker

*Make every throw count.*

Flite is a mobile-style web app prototype that helps disc golfers record rounds and throwing performance without interrupting play. It was built for a Web App One UX/UI design project.

> **Status:** design prototype. Distance measuring is simulated, and there is no server, database, GPS or smartwatch integration.

## The problem

Disc golfers want to understand and improve their game, but inconvenient tracking interrupts play and makes it hard to build a useful history. Flite aims to make tracking quick enough that players can stay focused on the round.

## What Flite does

| Benefit | How |
| --- | --- |
| **Save time** | Start a throw with one big button, mark where it lands, and the distance saves automatically. |
| **Track progress** | Review past rounds, scores, and trends over time. |
| **Improve** | See areas to work on and open guides and drills that match them. |

## Run it

No build step or server is needed. Open `index.html` in a browser, or serve the folder with any static host (for example GitHub Pages).

All data is stored in your browser (`localStorage`) and never leaves your device.

## Live demo (GitHub Pages)

The app is plain static files, so it works on GitHub Pages with no build. Once Pages is enabled it is served at:

https://calvintthao.github.io/FliteApp/

To enable it: repository **Settings → Pages → Build and deployment → Source: Deploy from a branch**, then choose **main** and **/ (root)**.

## Project structure

```
index.html   Page shell
.nojekyll    Tells GitHub Pages to serve the files as-is
styles.css   Styles and brand palette
app.js       App state, screens, and logic
```

## Features

- **Account:** create an account or log in. "Explore the demo as Alex" loads sample data.
- **Launch:** a short Flite logo animation plays, then the app opens on the **sign-in** screen every time (a saved session is not restored; your email is pre-filled). After signing in you land on the **Play** screen. With no account yet, you see Create Account / Log in.
- **Home:** an illustrated disc golfer with the line "Never stop throwing" and a **Start playing** button. Scroll down for full-screen **Events** sections (sample events in this prototype) with an "I'm interested" button.
- **Play:** choose a course on a map, then track the round.
  - **Course map:** Flite first shows a screen asking permission to use your location (**Allow location & find courses**, or **Not now** for sample courses). Pins then show nearby disc golf courses. Tap a pin (or a course chip) to choose one. Flite finds courses within about 50 miles (up to 25) using OpenStreetMap data, and sorts them by distance.
  - **Look in another area:** type a city or ZIP code under the map to see courses there (needs a normal browser; the preview blocks the lookup).
  - One disc-shaped button: **Start / Throw**, then the button turns orange and says **Walk to Disc** for a few seconds while you walk to your disc. Flite then measures the distance on its own and goes back to **Start Throw**, so there's nothing extra to tap. The distance is saved and the next throw is ready. No list of distances is shown.
  - If a distance can't be measured, retry or type it in. **Undo last throw** removes a mistake.
  - **In the basket!** ends the hole and plays a short result animation (Birdie, Par, Bogey…), then moves on to the next hole automatically (tap to skip). When the round ends (after the last hole, or **Finish round early** and a confirmation), a short "Round over" animation plays, then the scoreboard slides up from the bottom with a friendly verdict (Good job!, Could be better…). Hole score is the number of throws; the last throw counts as the putt.
- **Round summary:** the scoreboard (hole, par, throws, result in words) is on top, with round statistics below.
- **Bag:** the same light, underlined style as Activity: your discs as simple rows (with Remove links) and an "Add a disc" form with a name and a kind picker (putter, mid-range, fairway driver, distance driver). No flight numbers.
- **Goals:** a simple weekly goals tab (Monday to Sunday). Tap a suggested goal or pick your own: play rounds, play holes, sink a long putt, or throw far, with preset targets or your own number. Each goal shows a progress bar, a ✓ Reached badge when done, days left this week and a short note about last week. Up to four goals; they repeat every week and progress comes from finished rounds.
- **Activity:** an overall summary and a simple list of all your rounds (date, time, course, holes, time spent). Tap a round and a sheet slides up with a title like "Friday Evening Match", a friendly verdict, key numbers, the full scoreboard, a notes box and an **Add your disc** link. Below: the **What do you want to work on?** tabs (Driving / Mid-range / Putting).
- **Profile:** tap the circle with your initials (top left; the Flite logo sits top right). Inside: **My Bag**, Guides, experience level, sample data, clear data, and a **settings gear**.
- **Settings:** email, phone, region, language (saved on this device; the app text is English only in this prototype), Contact us (opens an email to a placeholder address, `support@example.com`, to replace before launch), Log out and Delete account (with confirmation).
- **Guides:** a grid of square picture tiles with just the guide title. Tap one to read it; a check marks the guides you've read.

## Personas and flows

The design is informed by four personas:

| Persona | Who | Main flow |
| --- | --- | --- |
| **Emily** | Beginner learning the game | Create account → dashboard → learn rules and beginner guides |
| **Dylan** | Data-driven regular player | Progress → round history → compare rounds → stats and guides |
| **Alex** | Returning player with little time | Play → pick course → throw and track distance → review round |
| **Melissa** | Former pro, putting focus | Progress → putting stats → set a goal and track it |

## Visual identity

| Color | Hex | Role |
| --- | --- | --- |
| Navy | `#001234` | Focused, professional foundation |
| Cyan | `#1DDDFD` | Energy, visibility, brand accent |
| White | `#FAFBFD` | Clean, readable content |

Typeface: Roboto.

## Known limits

- Distance measuring is **simulated**. Real GPS or smartwatch tracking is a design concept and is not implemented.
- Accounts live only in the browser, with no server. Passwords are hashed client-side, but this is not real authentication.
- Sample rounds are generated demo data, not real performance data.
- Putting stats come from the last throw on each hole. A hole finished in one throw (an ace) is not counted as a putt.
- The course map needs location permission and a network connection for live nearby courses and map tiles. Without them it falls back to a few sample Milwaukee-area courses. Hole lengths and pars are simulated.
- Social play (friends and groups) and smartwatch support are not built.

## Open design questions

1. Should distance come from GPS, manual entry, or both, and what happens when accuracy is poor?
2. Does the player record every throw or only selected ones?
3. What should the Bag section manage beyond disc names and flight numbers?
4. Which statistics belong in a first version, and which are advanced?
5. How are guides and goals reached from the main navigation?
6. How should playing with friends work?
7. Which platform comes first: phone or smartwatch?
