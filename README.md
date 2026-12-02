# BuzzIt

BuzzIt is a simple web app for running virtual game rooms around a connected buzzer. A host creates a room, players join from their phones with a link or QR code, and everyone races to buzz in. The host sees who buzzed first, marks answers right or wrong, keeps score and can split players into teams.

BuzzIt is a fork of [Digibuzzer](https://codeberg.org/ladigitale/digibuzzer) by Emmanuel Zimmert / [La Digitale](https://ladigitale.dev), and builds on its full history.

## License

BuzzIt is released under the GNU AGPLv3, like Digibuzzer (see `LICENSE`). If you run a modified version for users over a network, you must offer them its source code. The "Source code" link in the app footer points to this repository for that reason.

Exceptions carried over from Digibuzzer:

- The Material Icons font is under the Apache License 2.0, and the Geist font is under the SIL Open Font License 1.1 (`public/fonts/Geist-OFL.txt`).
- The buzzer sounds (`public/fx/buzzer-*.mp3`), the alternative correct-answer sounds (`public/fx/vrai-*.mp3`) and wrong-answer sounds (`public/fx/faux-*.mp3`), except `vrai-defaut.mp3` and `faux-defaut.mp3`, were synthesized for Digibuzzer with FFmpeg's `aevalsrc` filter and are under the same license as the app.

## How it works

BuzzIt is a static site: GitHub Pages serves the HTML, CSS and JavaScript, and the browsers talk directly to a [Firebase Realtime Database](https://firebase.google.com/docs/database). There is no server to run.

- Everyone signs in anonymously, so there are no accounts. The browser that creates a room is its host.
- The host's browser runs the game logic that used to run on the server, using database transactions.
- `database.rules.json` enforces who may do what: only the host changes the room, players can only buzz and announce their own name, and written answers are visible only to the host and their author.
- Pages use `#/` URLs (`#/c/<room>` for the host, `#/p/<room>` for players), so they work on GitHub Pages without server rewrites.

## How buzzer timing works

The Winner is the Player who physically pressed first, not whose Buzz reached the Host first (see [docs/adr/0001](docs/adr/0001-judge-buzzes-by-press-time.md) and the glossary in [CONTEXT.md](CONTEXT.md)).

- Every device keeps a **Shared clock**: it measures its offset from the database server's clock with quick round trips and keeps the most precise one.
- **Let's go!** schedules the Buzzer opening half a second ahead on the Shared clock, so every buzzer lights up at the same moment whatever its connection. A phone that hears about it too late opens at once and counts its press from there (shown as "late start").
- Each Buzz carries its **Press time**. Half a second after the first Buzz arrives, the earliest Press time wins. A Buzz that arrives later than that cannot win.
- The Host sees the margin over the runner-up, marked as a close call when the clocks can't tell them apart, and everyone sees the Buzz order.

`tests/e2e/latence.cjs` checks this with simulated slow connections and wrong device clocks.

## Automatic cleanup

When the Host closes a Playroom, everyone sees a countdown: five minutes later the Playroom and all its data are deleted, so the database doesn't fill up with old games. The Host can download the results until then.

There is no server to run the timer, so whichever device is still showing the closed Playroom deletes it when the time comes. If everyone has left, the next device that took part and opens BuzzIt deletes it. The security rules let anyone delete a Playroom only once it is closed and past its deletion time. Playrooms that are never closed are not deleted.

## Requirements

Node.js 22+. Java 11+ only if you run the local Firebase emulators.

## Set up Firebase (once)

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com/). Google Analytics is not needed.
2. **Build > Realtime Database > Create database.** Pick a location and start in **locked mode**.
3. **Build > Authentication > Get started > Sign-in method:** enable **Anonymous**.
4. **Authentication > Settings > Authorized domains:** add `<your-user>.github.io` (and any custom domain).
5. **Project settings > Your apps > Add app > Web.** Copy the config values into `.env.production` (used by the deployed build) and, for local development, `.env.local` (see `.env.example`).
6. Publish the security rules: paste `database.rules.json` into **Realtime Database > Rules** and click **Publish**, or run:

```bash
npx firebase-tools deploy --only database --project <your-project-id>
```

The Firebase web config is public by design; the rules are what protect the data. Re-publish them whenever `database.rules.json` changes.

## Develop locally

```bash
npm ci
```

Against your Firebase project (uses `.env.local`, or `.env.production` values if you copy them there):

```bash
npm run dev
```

Or fully offline against the Firebase emulators. Start them in one terminal:

```bash
npm run emulateurs
```

and the app in another:

```bash
npm run dev:emulateur
```

The app runs at https://jdlee77.github.io/buzzit

## Test the security rules

Starts the emulators, runs `tests/regles.cjs` and stops them:

```bash
npm run test:regles
```

## Deploy to GitHub Pages

`.github/workflows/pages.yml` lints, tests the rules, builds and deploys on every push to `main`.

1. In the repository, **Settings > Pages > Build and deployment > Source:** choose **GitHub Actions**.
2. Put your Firebase web config in `.env.production` (committed; the values are public). The build reads it automatically.
3. Push to `main`. The site appears at `https://<your-user>.github.io/<repo>/`.

## Build variables

| Variable | Description |
|---|---|
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_URL`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Firebase web app config. |
| `VITE_DEFAULT_LANGUAGE` | `de`, `en`, `es`, `eu`, `fr` or `it`. Default `en`. |
| `VITE_FIREBASE_EMULATOR` | `1` to use the local emulators instead of a Firebase project. |

## Limits

- Rooms are not deleted automatically. Firebase's free Spark plan allows 1 GB of stored data and 100 simultaneous connections per database.
- Custom avatars are resized in the browser to a small image (150x160) and stored with the player's profile.

## Credits

Original application: [Digibuzzer](https://codeberg.org/ladigitale/digibuzzer) by Emmanuel Zimmert / La Digitale. You can support the original project through [Liberapay](https://liberapay.com/ladigitale/) or [Open Collective](https://opencollective.com/ladigitale).

Digibuzzer translations: Italian by [Paolo Mauri](https://codeberg.org/maupao); German by [kate](https://translate.codeberg.org/user/kate/), [Dirk](https://translate.codeberg.org/user/Dirk/), [Alexander Weller](https://translate.codeberg.org/user/weller@kreidezeit.kiwi/), [ThetaDev](https://translate.codeberg.org/user/ThetaDev/) and [PiegelerB](https://translate.codeberg.org/user/PiegelerB/); Spanish by [fersdt](https://translate.codeberg.org/user/fersdt/); Basque by [Eder Etxebarria](https://translate.codeberg.org/user/eder@betxepare.eus/).
