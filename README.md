# Math World

A maths adventure for New Zealand children in Years 1 to 10, which is ages 5 to 14.
The topics, and the year each question belongs to, follow the New Zealand curriculum.
Explore 15 islands, each with its own shape and its own maths games.
Talk to the islanders and learn from them, find hidden decorations for your cats, bring home new cats, buy clothes and light the lighthouse to reach the next island.
Walk up to another player to build a bridge together or race each other, but players cannot chat.
Zoom in and out with the mouse wheel, a trackpad or a pinch, on the islands and inside the houses.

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
| Treasure Dive (3D) | Steer a submarine to the right depth and unlock chests | Counting, sums, estimating, decimals, negatives, fractions and percentages of amounts, speed, plus any topic on the locked chests |
| Magic Potion (2D) | Pour, mix and line up potions, then finish the spell | Number bonds, adding, place value, times tables, fraction sums, decimals, percentages, ratio, plus one topic for the spell |
| Dolphin Dash (3D) | Ride a dolphin, leap over rocks and swim through the gate with the right answer | Any topic that is switched on |
| Stepping Stones (3D) | Hop across the river along a number pattern | Counting on and back, skip counting, times tables, patterns, powers, line rules, quadratics |
| Market Stall (3D) | Put the right goods or money on the tray for each customer | Counting, money and change, times tables, decimals, percentages, recipes, GST and interest |
| Garden Builder (3D) | Choose the rows and the flowers in each row | Counting, equal groups, times tables, dividing, area and perimeter, equations, similar shapes, quadratics |
| Owl Post (3D) | Fly each letter to the right bird house | Counting, numbers in te reo Māori, place value, big numbers, fractions, decimals and negatives on a line, coordinates, inequalities |
| Snow Bridge (3D) | Load the sled with planks that fill the gap exactly | Number bonds, adding, two-digit sums, fraction sums, powers, Pythagoras |
| Rocket Launch (3D) | Set the fuel, the clock or the ramp, then launch | Counting, telling the time, how long things take, times tables, order of operations, powers, angles, speed |
| Balance Temple (3D) | Make both sides of the scales weigh the same | Number bonds, adding, times tables, units, powers, expressions, equations |
| Pyramid Builder (3D) | Pick the three blocks that fit | Number bonds, shapes, area, angles, equal fractions, primes, algebra, quadratics |
| Candy Factory (3D) | Mix, share and pack the sweets | Counting, equal groups, halves, dividing, fractions and percentages of amounts, ratio, chance |

If none of a game's own topics are switched on, it asks ordinary questions from the topics that are.

Finishing a game pays coins and rolls for one of 152 cats.
Coins and cats from the first version are copied over the first time the new game opens.
The old save is only ever read, never changed.

## The islanders

Four islanders stand around each island, and each one teaches their own topics.
Walk up to one, or tap them, and press Talk.

| Where they stand | What they teach |
| --- | --- |
| By the jetty | Adding and taking away, big and negative numbers, estimating, order of operations, spotting mistakes, turns and directions, how long things take, inequalities, speed |
| By the cottage | Number bonds, place value, fractions, decimals, percentages, ratio, telling the time, units, volume |
| Near the dressing room | Shapes, symmetry, angles, money, GST and interest, reading graphs, averages, number sentences, algebra |
| By the pond | Counting, numbers in te reo Māori, times tables, dividing, primes, area, circles, Pythagoras, powers, patterns, chance |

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
| Cottage (purple roof) | The cauldron, which starts Magic Potion, on islands with that game, and the dressing-up chest on the others |
| Cat house (red roof) | Your cats, napping or wandering, and the cat book |
| Dressing room (teal roof) | A mirror where you buy and change clothes or change character, and outfits on show |

The cat book and the clothes are only in their houses, not in the top bar.

`src/island/indoors.ts` lists the furniture, walls and doors of each room, and `src/island/room.ts` draws them.
The island and the rooms share their walking, cats and other players through `src/island/walk.ts`.

## Finding a player's level

A new player picks a school year from 1 to 10, or skips it, and then answers 8 quick questions.
The questions move up or down a year with each answer, and the best fit is where the player starts.
`src/maths/finder.ts` holds the rules, and its `jump` function decides how far to move after each answer.

After that only the player's answers change the difficulty.
Settings has a "Question level" choice that holds the questions at one year, or goes back to Auto, and a button to find the level again.

Players in Years 1 to 3 get bigger tap answers, more pictures and questions read aloud.

## Islands and the lighthouse

There are 15 islands, and the save calls each one a level.
Each island has three games, and none of them were on the island before it.
The last island has all twelve.

| Island | Shape | Games |
| --- | --- | --- |
| 1 Meadow | Round, with a cove | Garden Builder, Stepping Stones, Market Stall |
| 2 Seaside | Crescent | Treasure Dive, Dolphin Dash, Magic Potion |
| 3 Forest | Leaf | Owl Post, Garden Builder, Stepping Stones |
| 4 Mountain | Long ridge | Snow Bridge, Magic Potion, Dolphin Dash |
| 5 Space | Ring around a crater | Rocket Launch, Owl Post, Market Stall |
| 6 Jungle | Two halves and a bridge | Balance Temple, Stepping Stones, Snow Bridge |
| 7 Desert | Wide dunes | Pyramid Builder, Market Stall, Rocket Launch |
| 8 Candy Land | Heart | Candy Factory, Balance Temple, Magic Potion |
| 9 Volcano | Horseshoe | Snow Bridge, Dolphin Dash, Pyramid Builder |
| 10 Crystal Caves | Jagged star | Treasure Dive, Candy Factory, Owl Post |
| 11 Cloud Kingdom | Chain of small islands | Rocket Launch, Pyramid Builder, Garden Builder |
| 12 Deep Ocean | Fish | Treasure Dive, Dolphin Dash, Balance Temple |
| 13 Fairy Garden | Flower | Magic Potion, Owl Post, Candy Factory |
| 14 Dreamland | Moon and a star | Stepping Stones, Snow Bridge, Rocket Launch |
| 15 Rainbow Realm | Rainbow arc | All twelve |

A new island also brings:

- a new look, set in `src/island/themes.ts`
- its own topics, which about two in three questions come from, and its own story words, from `src/maths/story.ts`
- 3 hidden decorations, from `src/save/finds.ts`
- 10 new cats, from `src/save/cats.ts`
- new clothes in the dressing room, from `src/art/wear.ts`

Players can go back to any island that is open.

Right answers earn XP, and each island pays more than the one before: 10 on Meadow, 40 on Space, 900 on Rainbow Realm.
A right answer with a hint earns 60% of that, and one on a second try earns 40%.
The bar grows at the same pace, so an island takes 12 to 25 right answers when it is played on that island.
Playing Meadow to open a much later island would take hundreds of answers.
All of this is set in `src/save/xp.ts`.

A full bar opens the lighthouse challenge: 10 questions on the island's own topics at the player's own level, with one try each and no hints.
Getting 8 right opens the next island.
A player who misses it sees which topics to practise and which islander can help, and can try again after finishing one game.

- `src/save/islands.ts` holds the games and topics of each island.
- `src/island/plans.ts` holds the shape of each island and where everything stands.

## Hidden decorations

Three things are hidden on each island, in bushes, sand and crates, and every player's are in different places.
Walk up to a rustling spot and press the button to look.
Each one is something a cat can wear on its head, face, neck or back, and there are 45 in all.
Cats try them on from the cat book, or at the dressing-up chest in the cottage.

## Topics

The Topics screen lists the topics under the six curriculum strands and shows the school year each one is at.
It switches each topic on or off, and every game follows it.
Topics nobody has touched are picked to suit the player's level.
Early topics such as counting to 20 drop out once a player has outgrown them.

## Other players

Up to 8 players share a room, and everyone in it is on the same island.
They see each other's character, clothes, cat, position, emotes and dances, and can pet each other's cats.
Players inside a house are only seen by others in the same house.

- There is no text, no accounts and nothing is stored.
- The server gives each player a nickname such as "Sparkly Otter".
- Every message is checked against fixed lists in `src/live/protocol.ts`, and anything else is dropped.
- "See other players" in Settings turns the connection off.
- "Let players ask you to play" in Settings turns invites off but keeps the other players.

### Playing together

Walk up to a player, or tap them, and press "Play with" to pick a game.
They have 20 seconds to answer.
A no, no answer and a player who is already in a game all look the same to the one who asked: "is busy just now".
After a no, the same player cannot ask them again for a minute.

| Game | How it works together |
| --- | --- |
| Snow Bridge | Each player builds from their own side until the 6 gaps are filled and they meet in the middle |
| Dolphin Dash | Both race the same course, and right answers count for more than finishing first |

Each player gets questions at their own level, so a Year 2 and a Year 8 can play each other.
Both keep the coins, XP and cat they earn, whoever wins.
If one leaves, the other can finish alone and still gets the prize.

- `src/live/pairs.ts` holds the rules for asking, answering and leaving, and runs on the server.
- `src/live/match.ts` is the match as one player's game sees it.
- During a match the players only send numbers: how far along they are, how many they got right, and whether they have finished.
- The server decides who finished first, and `raceWinner` in `src/games/dash/rules.ts` turns that and both players' answers into a result.
- `src/games/partner.ts` draws the other player.

## How the maths works

There are 53 topics with 242 levels between them, in `src/maths/topics/`, and `src/maths/skills.ts` lists them.
Each topic sits in one strand and each of its levels belongs to one school year, so a topic can have as many levels as it needs.
Each game tags its own puzzles with school years in the same way, in its `*_LEVELS` record.
Every question is made to be worked out without a calculator.
`src/maths/solver.test.ts` works out the answers a second way, from the words of the question, and checks that the numbers stay small enough to do by hand.

Questions are typed, placed on a line or grid, put in order, chosen, or found as a mistake in someone's working.

- The first try at a question is the only one that counts towards progress.
- A wrong first try explains the likely slip and gives a hint and a second go.
- A second miss shows the worked steps, with a picture where one helps.
- Three right answers in a row without a hint move a topic up a level, and two misses in a row move it down.
- `reviewDelay` in `src/maths/learner.ts` decides how soon a topic comes back.
- `nextSkill` in the same file favours topics that are weak or due.

## The New Zealand curriculum

The years come from the Mathematics and Statistics part of the National Curriculum Statement 2026, which schools must use from 1 January 2027.
The strands are Number, Algebra, Measurement, Geometry, Statistics and Probability.
`src/maths/curriculum.test.ts` checks that every year has questions close to that year in every strand, apart from Probability, which starts at Year 5.

Some of the curriculum cannot be done on a screen, or not yet:

- Hands-on work, such as using a protractor, drawing shapes and collecting data, is only covered by questions about it.
- Numbers in te reo Māori are shown and are never read aloud, because an English browser voice would say them wrongly.
- The te reo Māori words have not been checked by a speaker yet.

## Dev tools

Cmd+Shift+\ on a Mac, or Ctrl+Shift+\ elsewhere, opens a small panel.
It jumps between islands, fills the XP bar, adds coins, unlocks the decorations, opens any game and shows the answers.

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
│   ├── post/       streets.ts is the rules, post.ts the 3D world
│   ├── bridge/     gaps.ts is the rules, bridge.ts the 3D world
│   ├── rocket/     launches.ts is the rules, rocket.ts the 3D world
│   ├── balance/    loads.ts is the rules, balance.ts the 3D world
│   ├── pyramid/    blocks.ts is the rules, pyramid.ts the 3D world
│   ├── factory/    boxes.ts is the rules, factory.ts the 3D world
│   ├── rounds.ts   What every game but dive, potion and dash shares: rounds, coins and scoring
│   ├── workshop.ts The scene, camera and player that the last six share
│   ├── partner.ts  The other player in a game for two
│   └── challenge/  The lighthouse challenge
├── live/           Messages, rooms, matches and the client for other players   (unit tested)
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
