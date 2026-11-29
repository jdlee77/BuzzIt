# BuzzIt

BuzzIt is a simple web app for running virtual game rooms around a connected buzzer. A host creates a room, players join from their phones with a link or QR code, and everyone races to buzz in. The host sees who buzzed first, marks answers right or wrong, keeps score and can split players into teams.

BuzzIt is a fork of [Digibuzzer](https://codeberg.org/ladigitale/digibuzzer) by Emmanuel Zimmert / [La Digitale](https://ladigitale.dev), and builds on its full history.

## License

BuzzIt is released under the GNU AGPLv3, like Digibuzzer (see `LICENSE`). If you run a modified version for users over a network, you must offer them its source code. The "Source code" link in the app footer points to this repository for that reason.

Exceptions carried over from Digibuzzer:

- The Roboto Slab and Material Icons fonts are under the Apache License 2.0, and the Mona Sans Expanded font is under the SIL Open Font License 1.1.
- The buzzer sounds (`public/fx/buzzer-*.mp3`), the alternative correct-answer sounds (`public/fx/vrai-*.mp3`) and wrong-answer sounds (`public/fx/faux-*.mp3`), except `vrai-defaut.mp3` and `faux-defaut.mp3`, were synthesized for Digibuzzer with FFmpeg's `aevalsrc` filter and are under the same license as the app.

## Requirements

Node.js 22+ and Redis 7+.

## Install dependencies

```bash
npm ci
```

## Run the development server on localhost:3000

Start Redis, then:

```bash
npm run dev
```

## Environment variables

Put these in a `.env` file at the project root.

| Variable | Description |
|---|---|
| `DOMAIN` | Protocol and domain, for example `https://buzzit.example.com`. Used in production only. |
| `PORT` | Local server port. Default `3000`. |
| `REVERSE_PROXY` | `1` if a reverse proxy such as Nginx serves static files instead of Express. Default `0`. |
| `TRUST_PROXY` | Express `trust proxy` setting: `true`, `false`, a number of trusted proxies, or a list of IPs/subnets. Default `1`. |
| `NODE_CLUSTER` | `1` to run Node.js in cluster mode. Default `0`. |
| `EARLY_HINTS` | `1` to send 103 Early Hints. Default `0`. |
| `DB_HOST` | Redis host. |
| `DB_PWD` | Redis password. |
| `DB_PORT` | Redis port. Default `6379`. |
| `SESSION_KEY` | Express Session secret. |
| `SESSION_DURATION` | User session length in milliseconds. |
| `COOKIE_SECURE` | `1` for a Secure, SameSite=None session cookie in production. Default `1`. Set `0` only to test over plain HTTP locally. |
| `VITE_LEGAL_TERMS_LINK` | Link to your legal notice. |
| `VITE_DEFAULT_LANGUAGE` | `de`, `en`, `es`, `eu`, `fr` or `it`. Default `en`. |
| `UMAMI_SCRIPT_URL` | Umami analytics script URL (optional). |
| `UMAMI_WEBSITE_ID` | Umami website ID (optional). |

`VITE_*` variables are compiled into the client bundle, so changing them requires a rebuild.

## Build for production

```bash
npm run build
```

## Run with PM2

```bash
pm2 start ecosystem.config.cjs --env production
```

## Run with Docker

The `Dockerfile` is a multi-stage build (Vite/Vike build, then a production image). `docker-compose.yml` runs Traefik, the app and Redis; `docker-compose.override.yml` is loaded automatically and adapts it for local testing.

Create a `.env` file first. Local testing needs at least `DB_PWD` and `SESSION_KEY`. Production also needs `DOMAIN` and `ACME_EMAIL` (the address used for Let's Encrypt certificates).

### Local test

```bash
docker compose up --build
```

The override disables Traefik, exposes the app on `http://localhost:3000` and sets `COOKIE_SECURE=0` so sign-in works over HTTP.

### Production

Traefik handles HTTPS certificates (Let's Encrypt) and routes requests to the app:

```bash
./docker-production.sh
```

Redis data is kept in the `redis-data` Docker volume, which persists across redeploys.

## Credits

Original application: [Digibuzzer](https://codeberg.org/ladigitale/digibuzzer) by Emmanuel Zimmert / La Digitale. You can support the original project through [Liberapay](https://liberapay.com/ladigitale/) or [Open Collective](https://opencollective.com/ladigitale).

Digibuzzer translations: Italian by [Paolo Mauri](https://codeberg.org/maupao); German by [kate](https://translate.codeberg.org/user/kate/), [Dirk](https://translate.codeberg.org/user/Dirk/), [Alexander Weller](https://translate.codeberg.org/user/weller@kreidezeit.kiwi/), [ThetaDev](https://translate.codeberg.org/user/ThetaDev/) and [PiegelerB](https://translate.codeberg.org/user/PiegelerB/); Spanish by [fersdt](https://translate.codeberg.org/user/fersdt/); Basque by [Eder Etxebarria](https://translate.codeberg.org/user/eder@betxepare.eus/).
