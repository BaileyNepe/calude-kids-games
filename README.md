# Math World

A maths adventure for 5 to 14 year olds.
Walk around a 3D island, talk to the islanders and learn from them, play six maths games, bring home cats, buy clothes and light the lighthouse to reach the next island.
Other players on the island can be seen, but players cannot chat with each other.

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

> The dev server uses port **5180**, not Vite's default 5173 - another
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
Screen* gives an app-like icon that launches full screen - worth doing while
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
($99/year, from [developer.apple.com](https://developer.apple.com/programs/) -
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
| Treasure Dive (3D) | Steer a submarine to the right depth and unlock chests | Counting, sums, negatives, decimals, fractions and percentages of amounts, estimating, plus any topic on the locked chests |
| Magic Potion (2D) | Pour, mix and line up potions, then finish the spell | Number bonds, adding, times tables, fraction sums, decimals, percentages, ratio, plus one topic for the spell |
| Dolphin Dash (3D) | Ride a dolphin, leap over rocks and swim through the gate with the right answer | Any topic that is switched on |
| Stepping Stones (3D) | Hop across the river along a number pattern | Counting on and back, skip counting, times tables, sequences |
| Market Stall (3D) | Put the right goods or money on the tray for each customer | Counting, how many more, money and change, decimals, discounts, unit prices |
| Garden Builder (3D) | Choose the rows and the flowers in each row | Counting, equal groups, times tables, sharing, area and perimeter, equations |

If none of a game's own topics are switched on, it asks ordinary questions from the topics that are.

Finishing a game pays coins and rolls for one of 152 cats.
Coins and cats from the first version are copied over the first time the new game opens.
The old save is only ever read, never changed.

## The islanders

Four islanders stand around each island, and each one teaches their own topics.
Walk up to one, or tap them, and press Talk.

| Where they stand | What they teach |
| --- | --- |
| By the jetty | Adding and taking away, negative numbers, order of operations, estimating, spotting mistakes |
| By the potion cottage | Making 5, 10 and 20, place value, fractions, decimals, percentages, ratio, telling the time |
| Near the dressing room | Shapes, money, angles, graphs, averages and chance, algebra |
| By the pond | Counting, times tables, dividing, area, powers, patterns |

The spot decides the topics, because the four people change with the character the player picked.
Everything they say is written in the code, so it works offline and the maths is always checked.

A lesson has three parts: one idea, a worked example shown a step at a time, and a question like it to try.
A right answer earns the usual XP, and a first miss shows the first step again when that would not give the answer away.
`pickLesson` in `src/maths/lessons.ts` chooses the topic: what the player has been getting wrong first, then something new at their level, and only topics that are switched on.

- `src/island/islanders.ts` holds where they stand, what they teach and what they say.
- `src/maths/ideas.ts` holds the one idea for each topic and level.

## The houses

Every house on the island opens into its own room.

| House | Inside |
| --- | --- |
| Potion cottage (purple roof) | The cauldron, which starts Magic Potion |
| Cat house (red roof) | Your cats, napping or wandering, and the cat book |
| Dressing room (teal roof) | A mirror where you buy and change clothes or change character, and outfits on show |

The cat book and the clothes are only in their houses, not in the top bar.

`src/island/indoors.ts` lists the furniture, walls and doors of each room, and `src/island/room.ts` draws them.
The island and the rooms share their walking, cats and other players through `src/island/walk.ts`.

## Finding a player's level

A new player picks an age from 5 to 14, or skips it, and then answers 8 quick questions.
The questions jump up or down in age with each answer, and the best fit is where the player starts.
`src/maths/finder.ts` holds the rules, and its `jump` function decides how far to move after each answer.

After that only the player's answers change the difficulty.
Settings has a "Question level" choice that holds the questions at one age, or goes back to Auto, and a button to find the level again.

Players at age 7 or under get bigger tap answers, more pictures and questions read aloud.

## Islands and the lighthouse

There are 15 islands, and the save calls each one a level.
Right answers earn XP: 10 on a first try, 6 with a hint and 4 on a second try.
Enough XP opens the lighthouse, and the amount grows from 120 to 250, set in `src/save/xp.ts`.

The lighthouse challenge is 10 questions at the player's own level, with one try each and no hints.
Getting 8 right opens the next island.
A player who misses it sees which topics to practise and which islander can help, and can try again after finishing one game.

A new island brings:

- a new look for the island, set in `src/island/themes.ts`
- 10 new cats, from `src/save/cats.ts`
- new clothes in the dressing room, from `src/art/wear.ts`

Players can go back to any island that is open.

## Topics

The Topics screen switches each maths topic on or off, and every game follows it.
Topics nobody has touched are picked to suit the player's level.
Early topics such as counting to 20 drop out once a player has outgrown them.

## Other players

Up to 8 players share an island.
They see each other's character, clothes, cat, position, emotes and dances, and can pet each other's cats.
Players inside a house are only seen by others in the same house.

- There is no text, no accounts and nothing is stored.
- The server gives each player a nickname such as "Sparkly Otter".
- Every message is checked against fixed lists in `src/live/protocol.ts`, and anything else is dropped.
- "See other players" in Settings turns the connection off.

## How the maths works

There are 32 topics in `src/maths/skills.ts`, each with three levels and an age for each level.
The topics for ages 5 to 8 are written in `src/maths/early.ts`.
Every question is made to be worked out without a calculator.
`src/maths/solver.test.ts` works out the answers a second way, from the words of the question, and checks that the numbers stay small enough to do by hand.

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
├── maths/          Topics, questions, lessons, checking and progress   (unit tested)
├── save/           Save file and the cat catalogue            (unit tested)
├── games/
│   ├── dive/       missions.ts is the rules, dive.ts the 3D world
│   ├── potion/     recipes.ts is the rules, potion.ts the scene
│   ├── dash/       rules.ts is the rules, dash.ts the 3D world
│   ├── stones/     trails.ts is the rules, stones.ts the 3D world
│   ├── market/     orders.ts is the rules, market.ts the 3D world
│   ├── garden/     beds.ts is the rules, garden.ts the 3D world
│   ├── rounds.ts   What stones, market and garden share: rounds, coins and scoring
│   └── challenge/  The lighthouse challenge
├── live/           Messages, rooms and the client for other players   (unit tested)
├── server/         The web server
├── island/         The harbour, its houses and its islanders, plus the stage for prizes and characters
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
