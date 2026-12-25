# Math World

A maths adventure for 9 to 14 year olds.
Walk around a 3D island, dive for treasure, brew potions, race a dolphin, bring home cats and buy clothes.
Other players on the island can be seen, but there is no chat.

The first version of the game still works at `/classic.html`, and its notes are in [src/classic/README.md](src/classic/README.md).

## Running it

```bash
npm install
npm run dev        # http://localhost:5180
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server, reachable from a tablet on the same network |
| `npm run build` | Typecheck, then production build into `dist/` |
| `npm run build:server` | Bundles the web server into `build-server/` |
| `npm start` | Serves `dist/` and the other-players connection, after both builds |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests (Vitest) |
| `npm run test:watch` | Unit tests in watch mode |

> The dev server uses port **5180**, not Vite's default 5173 — another
> project on this machine already binds 5173 on IPv6 localhost, and the two
> servers can coexist at the OS level while `localhost` silently resolves to
> the wrong one.

## Deploying to the web

The game is hosted on **Railway**.
`Dockerfile` builds the game and a small Node server, and `railway.json` points Railway at that Dockerfile, so there is nothing to fill in by hand:

1. Push this repo to GitHub.
2. At [railway.app](https://railway.app) → *New Project* → *Deploy from GitHub
   repo* → pick the repo.
3. Under *Settings → Networking*, press *Generate Domain* to get a public URL.
4. Under *Settings → Edge*, turn on *Enable CDN Caching*. It's free on every
   plan and off by default. There is no config-as-code key for it, so it has
   to be clicked once per service.

Every push to the default branch redeploys.
Railway injects `PORT` and the server reads it, so don't set it yourself.
`/healthz` is the healthcheck endpoint Railway waits on before switching traffic to a new build.

The CDN obeys the `Cache-Control` headers set in `src/server/main.ts`.
Hashed files under `/assets/` are cached for a year, while everything else is checked on every request so a deploy is visible immediately.

Keep the service at one instance.
Players are matched in memory, so two instances would split them into groups that cannot see each other.

To run the image locally exactly as Railway will:

```bash
docker build -t math-world .
docker run --rm -e PORT=8080 -p 8080:8080 math-world
```

On an iPad, opening the site in Safari and choosing *Share → Add to Home
Screen* gives an app-like icon that launches full screen — worth doing while
the TestFlight build is pending.

## Building the iOS app

Capacitor wraps the built web game in a native shell. The Xcode project is
already generated and configured (landscape-only, full screen, no zoom).

```bash
npm run ios:open      # builds, syncs, and opens Xcode
```

Then, in Xcode:

1. Select the **App** target → *Signing & Capabilities*.
2. Set **Team** to your Apple Developer account, and change the **Bundle
   Identifier** from `com.mathworld.game` to something you own
   (e.g. `com.yourname.mathworld`). Keep `capacitor.config.ts`'s `appId` in
   sync with it.
3. Plug in an iPad, pick it as the run target, and press ▶ to test on device.
4. For TestFlight: *Product → Archive*, then *Distribute App → App Store
   Connect → Upload*.

**Requirements:** TestFlight needs a paid Apple Developer account
($99/year, from [developer.apple.com](https://developer.apple.com/programs/) —
approval usually takes a day or two). You'll also need to create the app
record in App Store Connect with the same bundle identifier before the first
upload.

The iOS app loads its files from the device, so it has to be told where the other players are.
Set `VITE_LIVE_URL` to `wss://<your web address>/live` when building it, or the app plays on its own.

After any change to the game, re-run `npm run ios:sync` to copy the new build
into the iOS project.

## The games

| Game | What you do | Maths |
| --- | --- | --- |
| Treasure Dive (3D) | Steer a submarine to the right depth and unlock chests | Negatives, decimals, fractions and percentages of amounts, estimating, plus any topic on the locked chests |
| Magic Potion (2D) | Pour, mix and line up potions, then finish the spell | Fraction sums, decimals, percentages, ratio, plus one topic for the spell |
| Dolphin Dash (3D) | Ride a dolphin, leap over rocks and swim through the gate with the right answer | Any topic that is switched on |

Finishing a game pays coins and rolls for one of 152 cats.
Coins and cats from the first version are copied over the first time the new game opens.
The old save is only ever read, never changed.

## The houses

Every house on the island opens into its own room.

| House | Inside |
| --- | --- |
| Potion cottage (purple roof) | The cauldron, which starts Magic Potion |
| Cat house (red roof) | Your cats, napping or wandering, and the cat book |
| Dressing room (teal roof) | A mirror that opens the clothes shop, and outfits on show |

`src/island/indoors.ts` lists the furniture, walls and doors of each room, and `src/island/room.ts` draws them.
The island and the rooms share their walking, cats and other players through `src/island/walk.ts`.

## Levels

There are 15 levels, and each one is a place.
Finding 5 cats from the newest place opens the next.

A new level brings:

- a new look for the island, set in `src/island/themes.ts`
- 10 new cats, from `src/save/cats.ts`
- new clothes in the shop, from `src/art/wear.ts`
- harder questions, through `pitch` and `mathsAge` in `src/maths/learner.ts`

Players can go back to any place that is open.

## Topics

The Topics screen switches each maths topic on or off, and every game follows it.
Topics nobody has touched are picked by age and level.

## Other players

Up to 8 players share an island.
They see each other's character, clothes, cat, position, emotes and dances, and can pet each other's cats.
Players inside a house are only seen by others in the same house.

- There is no text, no accounts and nothing is stored.
- The server gives each player a nickname such as "Sparkly Otter".
- Every message is checked against fixed lists in `src/live/protocol.ts`, and anything else is dropped.
- "See other players" in Settings turns the connection off.

## How the maths works

There are 20 topics in `src/maths/skills.ts`, each with three levels.
Questions are typed, placed on a line or grid, put in order, chosen, or found as a mistake in someone's working.

- The first try at a question is the only one that counts towards progress.
- A wrong first try explains the likely slip and gives a hint and a second go.
- A second miss shows the worked steps, with a picture where one helps.
- Three right answers in a row without a hint move a topic up a level, and two misses in a row move it down.
- `reviewDelay` in `src/maths/learner.ts` decides how soon a topic comes back.
- `nextSkill` in the same file favours topics that are weak or due.

## Structure

```
src/
├── main.tsx        Entry point
├── game.ts         Moves between screens and owns the save
├── maths/          Topics, questions, checking and progress   (unit tested)
├── save/           Save file and the cat catalogue            (unit tested)
├── games/
│   ├── dive/       missions.ts is the rules, dive.ts the 3D world
│   ├── potion/     recipes.ts is the rules, potion.ts the scene
│   └── dash/       rules.ts is the rules, dash.ts the 3D world
├── live/           Messages, rooms and the client for other players   (unit tested)
├── server/         The web server
├── island/         The harbour and its houses, plus the stage for prizes and characters
├── art/            Loads and recolours the models in public/art
├── engine/         Rendering loop, input, sound, particles
├── ui/             React screens drawn over the 3D canvas
└── classic/        The first version of the game
```

Each game keeps its rules in a file with no graphics, so the rules can be tested without a browser.
Three.js draws the worlds, and React draws only the panels on top.
A world shares its state with React through a `Cell` (`src/engine/cell.ts`).

## Art

The models are free packs that need no credit (CC0), recoloured for this game.
People, buildings, plants and fish are by Quaternius, the cat is by Vuena, and the submarine is from the Mint library.
The files in `public/art` are built from those packs by the scripts in `scripts/`:

```bash
npx vite-node scripts/build-people.ts <folder with the unzipped packs>
```

## Tests

Run only the files that cover your change, for example:

```bash
npx vitest run src/games/dive
```
