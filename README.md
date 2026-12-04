# Ember Ridge 🔥

![Ember Ridge: the campfire, the Sasquatch and the reels on the ridge at dusk](steamos/art/hero.png)

A play-money slot machine set at a campsite on a forest ridge at dusk, for **Windows, SteamOS/Linux and Android**. Third in the family after King Mike and Sakura Fortune, built the same way: **TypeScript + PixiJS 8**, bundled with **esbuild**, packaged with **Electron** (desktop) and **Capacitor** (Android), and playable in any browser.

> **Play money only.** Nothing in this game has cash value.

## Quick start

```powershell
npm install
npm run serve      # build and play in a browser at http://localhost:5173 (saves to localStorage)
npm start          # build and launch in Electron (saves to %APPDATA%\ember-ridge\ember-save.json)
```

| Command | What it does |
|---|---|
| `npm run serve` | Bundle and serve the game at http://localhost:5173 |
| `npm start` | Bundle and launch Electron |
| `npm test` | Engine tests (paylines, paytable, Wild rules, strips, coins, anticipation, bonus buys, stats, songs) |
| `npm run sim` | RTP simulator: 10M spins on up to 8 threads (about 45 s); `-- --spins N --seed N --workers N`; writes `sim-report.txt` and fails outside the targets |
| `npm run sim:buy` | Bonus buy pricing: 200,000 buys of each feature (`-- --buys N`); writes `sim-buy-report.txt` and fails if a price returns outside 95.5–97% |
| `npm run strips` | Print the reel strips built from the config |
| `npm run cluster` | Build and open the separate **Cluster Edition** prototype at http://localhost:5174 |
| `npm run sim:cluster` | Quick RTP check for the Cluster Edition (1M spins) |
| `npm run dist` | Windows installer + portable `.exe` in `dist/` |
| `npm run dist:linux` | SteamOS / Linux x64 `tar.gz` with installer and Steam art |
| `npm run android:build` | Signed Android APK in `dist/` (`android:bundle` for a Google Play `.aab`) |
| `npm run steam-art` | Regenerate the Steam library artwork in `steamos/art/` |
| `npm run icon` | Regenerate the app icon (`build/icon.png`, `steamos/ember-ridge.png`) from `iconSvg()` in `art/campfire.ts` |
| `npm run icon:android` | Same, plus the Android launcher icons and splash screens (`android:build` and `android:bundle` run it for you) |
| `npm run typecheck` | TypeScript check |

## Builds

| Platform | Command | Output (in `dist/`) |
|---|---|---|
| **Windows** | `npm run dist` | `Ember Ridge Setup 1.0.0.exe` (installer, choose the folder; Start-menu and desktop shortcuts) and `Ember Ridge Portable 1.0.0.exe` (single file, no install) |
| **SteamOS / Steam Deck** | `npm run dist:linux` | `Ember Ridge-1.0.0-linux-x64.tar.gz`: the game plus `install.sh`, the `ember-ridge.sh` launcher, Steam library art and `README-STEAMOS.txt` |
| **Android** | `npm run android:build` | `Ember Ridge-1.0.0-android.apk` (signed, Android 7.0+); `npm run android:bundle` makes the `.aab` for Google Play |

All three are built on Windows. Electron is pinned to **45.5.0** (the same version as Sakura Fortune); once its Windows and Linux downloads are in electron-builder's cache, desktop builds need no internet.

- **Windows code signing:** the `.exe` files are unsigned unless a certificate is set (`CSC_LINK` and `CSC_KEY_PASSWORD`), so SmartScreen shows an "unknown publisher" warning; `SIGN_REQUIRED=1` makes an unsigned build fail. Same as Sakura Fortune.
- **SteamOS:** copy the tarball to the Deck, extract it and run `bash install.sh` in Desktop Mode. It installs to `~/Applications/EmberRidge`, adds a menu entry, adds the game to Steam and sets the library art. The launcher starts fullscreen in Game Mode. Saves: `~/.config/ember-ridge/`.
- **Android:** plays in portrait and landscape, immersive fullscreen, screen kept awake. The back button closes panels, stops autoplay, skips ahead, or sends the app to the background. Saves use Android SharedPreferences with the same backup and recovery as desktop. Needs JDK 21 and the Android SDK (`JAVA_HOME` / `ANDROID_HOME`, or the defaults in `%LOCALAPPDATA%\Android\jdk21` and `%LOCALAPPDATA%\Android\Sdk`).
- **Android signing key:** the first build created `android/keystore/ember-ridge-release.jks` and `android/keystore.properties` (random password). **Back these up**: updates to an installed app must be signed with the same key. Both are git-ignored.
- **Windows saves:** `%APPDATA%\ember-ridge\ember-save.json` (with `ember-save.bak.json`).
- The Cluster Edition prototype is never included in these builds.

## Features at a glance

- **5×3 reels, 25 lines**, about **96% RTP** with medium volatility, credits or dollars at seven denominations.
- **Campfire Hold & Spin** with MINI / MINOR / MAJOR / GRAND jackpots and the **Sasquatch Stomp**.
- **Trail Map** pick bonus and **Night-Sky Free Spins** with Shooting Star Wild Multipliers.
- **Bonus buy**, **Add Play Money**, the **Camp Log** (stats), **Menu & Settings** with sound levels and reduced motion.
- An animated, painted **Sasquatch** mascot; five generated acoustic guitar songs, a crackling fire and crickets.
- Full **controller** support (Steam Deck, Xbox / PlayStation pads, Android), portrait and landscape layouts.

## Controls

| Key / button | Action |
|---|---|
| **Space** / SPIN | Spin; while the reels spin, slam-stop them; during a win, skip ahead |
| − / + | Bet: 25, 50, 75, 100, 150, 250 or 500 credits |
| 1¢ chip | Denomination: what one credit is worth (1¢ to $1) |
| Show $ / Show Credits | Show every amount in credits (default) or dollars |
| + Add | Add free play money: +$100, +$500 or +$1,000 (shown in credits or dollars to match the toggle) or any amount up to $1,000 at a time. Opens by itself when the balance can't cover the bet |
| Reset | Reset the balance to 10,000 credits ($100 at 1¢) |
| AUTO | Autoplay 10 / 25 / 50 / 100 spins; stops on any bonus; press again to stop |
| BUY | Buy a Bonus: Campfire Hold & Spin, Night-Sky Free Spins or the Trail Map at a set price (see below) |
| TURBO | Faster reels and animations |
| ⓘ / 📊 / ☰ / 🔊 / ⛶ | Paytable & rules · the Camp Log (stats) · Menu & Settings · the Sound menu (Sound on/off plus Master, Music, Fire & crickets and Effects sliders) · Fullscreen |
| **Controller** | A: spin / start / pick / OK · B: back · X: autoplay 25 · Y: buy a bonus · Start: Menu & Settings · D-pad: bet · LB/RB: credit value · LT: credits/$ · RT: turbo · View: sound on/off. In any dialog or menu the D-pad moves a highlight between its buttons and sliders (left/right moves a highlighted slider), A selects and B closes; in the rules and the Camp Log LB/RB turn the page and LT/RT switch this session / all time. While a controller is in use, prompts say "Press A" and a button guide for what is on screen shows in the top-left corner (landscape); touching the screen or the mouse switches back (Steam Deck, Xbox/PlayStation pads, Android controllers) |
| **Ctrl+D** | Debug panel (dev builds): force a line win, a Big/Mega/Epic Win, Hold & Spin (many coins, MINI, MINOR, MAJOR or the GRAND), the Trail Map (long hike, ×2, Bear Spray save, Bear ending), both features on one spin, Free Spins (3, 4 or 5 Moons, a star every spin, a retrigger) or anticipation |

## Project layout

```
src/
  config/math.ts        ALL game math: paytable (in line bets), 25 paylines, bets, denominations, reel strip
                        composition, Ember Coin values, jackpots, features, bonus-buy prices, win tiers, max win
  engine/game.ts        Pure game logic shared by the game, tests and simulators: strips, line evaluation,
                        Hold & Spin, Trail Map, free spins, bonus buy. Every spin returns a settled result
                        the renderer replays.
  engine/rng.ts         Seeded PRNG (simulator, strips) and crypto RNG (game)
  main/                 Electron main process, preload, save store (atomic writes + backup)
  cluster/              The separate Cluster Edition prototype (see the end of this file)
  renderer/
    main.ts             Game controller: spin flow, wallet, features, autoplay, bonus buy, menus,
                        controller cursor, win presentation, debug
    art/symbols.ts      The 13 reel symbols as painted SVG icons
    art/svg.ts          Frame, logo, dusk and night scenes, string lights, particles
    art/campfire.ts     Campfire, camp tent and the app icon
    art/sasquatch.ts    The Sasquatch rig parts
    art/trailMap.ts     The Trail Map, its landmarks and tokens
    scene/              Reels, background, mascot, Hold & Spin, Trail Map, free spins, celebrations
    ui/                 HUD, dialogs, the paytable / rules screen and the Camp Log
    save.ts, stats.ts   The save file and the Camp Log records
    motion.ts           Reduced motion
    audio.ts            Web Audio synth: crickets, crackling fire, the guitar songs, all effects.
                        The guitar is a fingerpicked (soft, warm) plucked-string model with a guitar-body
                        resonance; plucks are a little brighter when picked harder; reel stops sit left to right across
                        the stereo field; the coin rings with inharmonic metal partials; crackles come from
                        the fire's side
    songs.ts            Five acoustic guitar songs that take turns, each played twice (about a minute)
                        before another starts, never the same one twice in a row: Campfire (G-Em-C-D),
                        Lakeside (D-Bm-G-A arpeggios), Night Trail (A minor; preferred during Night-Sky
                        Free Spins), Ridge Waltz (3/4) and Old Hiker (boom-chick with bass walk-ups).
                        The debug panel's Next song button skips ahead.
tests/                  Engine, cluster, bonus buy, stats and song tests (`npm test`)
scripts/                Build, simulation, icon, Steam art and art-preview scripts
```

## Save

Wins are settled first: the bet (or a bonus-buy price) is taken, the whole win credited and recorded in the Camp Log, and the save written before the reels animate. The save keeps a backup copy and recovers from it if the main save is damaged (same scheme as Sakura Fortune).

## Menu, Camp Log and bonus buy (as in Sakura Fortune)

- **Menu & Settings** (☰, or Start on a controller): shortcuts to Rules & Pays, the Camp Log, Add Play Money and Fullscreen; the sound levels; **Motion** (Follow system / Reduced / Full: reduced turns off screen shake and keeps about a third of the sparks and bursts); the **controllers** connected right now; New session and Reset all stats; and **Quit game** in the desktop / Steam Deck and Android builds.
- **Camp Log** (📊): records for this session and for all time. Overview (spins, total bet and won, net, return, hit rate, biggest win, dry spells and streaks, Big/Mega/Epic wins, play money added, time played), Features (each bonus: triggered and bought, won, best, plus coins, Stomps and jackpots; Shooting Stars, retriggers and the best multiplier; picks, ×2s, sprays and bear endings), Best Wins (top 10) and Balance (a graph of the last 500 results). Forced debug spins and debug money are left out and only counted as debug actions. Time played counts while the game is visible and someone has played in the last 2 minutes.
- **Bonus buy** (BUY, or Y on a controller): base-game boards are drawn until one starts the chosen feature, and that board is settled exactly like a paid spin (its line wins and anything else it starts pay too). So a bought feature is a natural trigger, chosen for you. Prices (`BONUS_BUY` in `math.ts`), from `npm run sim:buy` with 1,000,000 buys of each:

| Feature | Price | Average value | Return |
|---|---|---|---|
| Campfire Hold & Spin | 35× bet | 33.5× | 95.7% |
| Night-Sky Free Spins | 50× bet | 48.4× | 96.7% |
| Trail Map | 27× bet | 25.9× | 95.8% |

Whole-number prices keep the costs in whole credits; the check passes from 95.5% to 97%. Full report: `sim-buy-report.txt`.

## Credits and license

All art, music and sound are generated in code for this project. Ember Ridge is a play-money game: nothing in it has cash value, and it cannot be used to gamble.

© adventurenerd619. All rights reserved. The source is public to read, but it is not licensed for reuse or redistribution.

## Campfire Hold & Spin

- **3 or more Ember Coins** anywhere start it (`HOLD_SPIN.triggerCount`). Press SPIN to begin.
- The coins lock, the reels clear and the campfire roars. **3 respins**, each one spun by the player: a pulsing "Press SPIN to respin" sits on the reel frame while it waits (free spins do the same). Every new coin resets them to 3.
- **Sasquatch Stomp:** on a respin where no coin lands, the Sasquatch may stomp (`stompChance` 12%, at most once per feature, `maxStomps`). He rears up, roars and slams the ground: the screen shakes and **1–3 Ember Coins** tumble into empty spots, resetting the respins to 3. It happens in about 43% of features.
- Each empty spot catches a coin with chance `landChance` + `heatPerCoin` × coins already locked (the fire grows as the grid fills).
- Coins show 1×–15× the bet, or a **MINI 20×**, **MINOR 50×** or **MAJOR 200×** jackpot. Filling all 15 spots adds the **GRAND 1,000×** on top of every coin.
- The four jackpots are always shown above the reels at the current bet.
- At the end every coin is counted one at a time into the campfire total.

Simulation (10M spins, seeds 2026, 11, 12, with the Sasquatch Stomp): Hold & Spin returns **22.4–22.6%**, triggers about **1 in 147**, averages **33×**, and fills the grid (GRAND) about once in **650 features**.

## Trail Map pick bonus

- **Trail Maps on reels 1, 3 and 5** start it. Press SPIN, and the reels give way to a parchment map of the ridge with **12 hidden spots** (Trailhead Rock, Bear Cave, Ember Falls and more).
- Tap a spot, or press SPIN to pick one at random. The spots hide (`TRAIL.items`): **4 prizes** (2×–25× the bet), **4 +1 Picks**, **1 ×2 Multiplier** for the final total, **1 Bear Spray** and **2 Bears**.
- You start with **3 picks**, and no Bear can be among them. The hike ends when the picks run out, or when you meet a Bear without Bear Spray. Bear Spray scares off one Bear. You keep everything you found.
- The wooden trail sign shows the running total, picks left, the multiplier and whether you carry Bear Spray. At the end the unpicked spots show what they hid, and the ×2 is applied.
- Picks are presentation only: the 12 items are shuffled when the bonus starts and the n-th spot you open reveals the n-th item, so the result is settled and saved before the map appears.

Simulation (4M spins): Trail Map returns **13.8%**, triggers **1 in 182**, averages **25.1×**, lasts **4.5 picks** on average; a Bear ends **25%** of hikes and the ×2 is found in **42%**.


## Night-Sky Free Spins

- **3, 4 or 5 Full Moons** award **8, 12 or 15** free spins (`FREE_SPINS.awards`). Press SPIN to start, then press SPIN for each free spin (SPIN while the reels turn slam-stops them).
- Dusk fades to a starry night with the northern lights and more fireflies; the reel frame darkens and a soft night pad plays, with the odd owl.
- On any free spin (`starChance`, 40%) a **Shooting Star** streaks over the reels and drops **1–3 Wild Multipliers** (×2, ×3 or ×5) onto random positions (never on a Moon).
- **Multipliers on the same winning line multiply together** (×3 and ×5 on one line make ×15).
- **3 more Moons** during the feature add **+5 spins**.
- Free spins use their own reel strips (`FS_COUNTS`): no Ember Coins or Trail Maps, so nothing else starts inside the feature.
- A **Total Win** summary closes the feature, then the ridge fades back to dusk.

## The Sasquatch

The mascot is a realistically painted Sasquatch standing at the tree line beside the reels (left side; under the reels on phones), with the campfire on the other side. He is a rig of separate parts (`src/renderer/art/sasquatch.ts`, animated in `scene/mascot.ts`): his fur is painted lock by lock, with thousands of tapered locks of hair hanging from seeds scattered inside each body part, each one coloured by the lighting (warm firelight on the reels' side, cool dusk on the other, a form light on every part), with a short fringe all round the outline so no edge is hard. His face, hands and feet get the same paint grain and specular bevel as the reel icons. The art is generated once at startup (about 700 KB of SVG, ~30 ms).

- Idles: breathing, blinking, a slow head turn; dozes off (with Z's) after 30 seconds without play.
- Reacts: a nod for small wins, a wave for wins of 5× or more (or a tap), a bouncing cheer when a bonus lands.
- Stomps in Campfire Hold & Spin (see above).

## Look and feel

- **Realistic materials:** wood grain generated from SVG noise (`ui/materials.ts`) on the HUD rail, the trail sign, the top rail and dialogs; dark glass plaques in brass bezels; bevelled buttons with icons; a glowing ember SPIN orb in a brass ring with circling arrows (they spin while the reels do); jackpots on glass with a light sweep; the WIN plaque glows after a win.
- **Realistic icons** (`art/symbols.ts`): the reel symbols are painted objects that still read as icons: a fur-textured bear, a canvas tent, a cedar canoe, leather boots, an enamel mug, brushed-metal and brass gear, a felt ranger hat with a WILD tag, a leaping rainbow trout, a cratered moon, scorched parchment and a reeded ember coin. They get noise-based surface texture, specular bevels, a warm light edge and a soft shadow, and each reel cell has a soft pool of light behind it, so every symbol stands off the dark reels.
- **Painted scenes:** the dusk and night backdrops have craggy, hazy mountain layers, needled pines, cloud banks, a lake that mirrors the ridge, and glass bulbs on the string lights. The Trail Map is aged parchment with a torn, scorched edge, paper grain and watercolour washes. Its landmarks and the tokens they reveal are painted to match the reel icons, and the tokens sit in brass rims.
- **Camp tent** (`campTentSvg` in `art/campfire.ts`): a canvas A-frame with its door flaps tied back, a lantern glowing inside, guy lines and pegs, in both scenes.
- **Campfire and app icon** (`art/campfire.ts`): a ring of firelit river stones, barked logs charred and glowing where they meet, and a bed of live coals under wispy flame sprites. The app icon is the same painted campfire under a starry sky over the ridge, in a brass bezel like the HUD's. It is rendered through Electron (`scripts/make-icon.cjs`) so the SVG textures and lighting come out exactly as in the game.
- Art previews for checking changes: `npx electron scripts/preview-symbols.cjs out.png`, plus `preview-scenes.cjs`, `preview-trailmap.cjs`, `preview-sasquatch.cjs` and `preview-campfire.cjs`.

## Polish

- **Anticipation:** after 2 Full Moons (or Trail Maps on reels 1 and 3), each remaining reel glows amber and slows to a crawl before it lands, with a rising drone.
- **Big / Mega / Epic Win** at 15× / 30× / 60× the bet: a full-screen celebration. The amount counts up and the title climbs through the tiers as it passes each one, each step with an ember burst and its own fanfare. Ember fountains rise from the corners, light rays turn behind the title, and fireflies swirl in from Mega Win up. SPIN skips ahead. Feature totals that reach a tier get the same celebration.
- Reels spin with a stretch blur and land with a bounce; each reel only shows symbols from its own strip while spinning. Winning lines are shown together, then one at a time.

## RTP and simulation

`npm run sim` plays 10,000,000 spins (all features played to the end) on up to 8 threads and writes `sim-report.txt`. The work is split into 8 seeded chunks, so a report depends only on `--seed`, never on the machine. It fails (exit code 1) if any target is missed: total RTP 95.5–96.5%, hit frequency 27–33%, medium volatility (std dev 5×–15× per spin), each feature's trigger rate, and the 5,000× cap.

Official report (`sim-report.txt`, with the Sasquatch Stomp): **50,000,000 spins, seed 2026: 96.30%** (±0.23%), all checks PASS. 10M runs on seeds 2026, 11 and 12: 96.03%, 95.92%, 96.03%.

| Part | RTP | Trigger | Average |
|---|---|---|---|
| Base game lines | 39.6% | | |
| Campfire Hold & Spin | 22.4% | 1 in 147 | 33× (GRAND about 1 in 130,000 spins) |
| Trail Map | 13.7% | 1 in 181 | 25× |
| Night-Sky Free Spins | 20.2% | 1 in 239 | 48× |

Hit frequency 30.1%; std dev 8.1× per spin (medium volatility). Big Win 1 in 173 spins, Mega 1 in 195, Epic 1 in 575. Biggest win in 50M spins: 4,226× (free spins); the 5,000× cap was never reached. Full report: `sim-report.txt`.

## Ember Ridge: Cluster Edition (prototype)

A separate look-and-feel test of a cluster-pays version, kept completely apart from the main game:

```powershell
npm run cluster    # http://localhost:5174
```

- **Its own files:** `src/cluster/` (page, styles, math, engine, controller) builds to `app/cluster/` and is served on its own port. It keeps its own play balance (`ember-cluster-proto` save key, 10,000 credits, Reset Balance). The main game never loads any of it; the prototype only borrows the main game's art, tweens and sounds, read-only.
- **7×7 grid** of the nine paying symbols with the same art, dusk ridge, campfire ambience and carved frame.
- **Clusters of 5+** matching symbols touching horizontally or vertically pay (bigger clusters pay more), light up with their amount, **explode** into embers, and the columns **tumble**: survivors fall and new symbols drop in.
- **Rising multiplier** for consecutive cascades in one spin: ×1, ×2, ×3, ×5, ×8, ×10 (cap), shown on the ladder beside the grid; it resets every spin.
- No bonuses. Big / Mega / Epic Win popups at 15× / 30× / 60×. Turbo and sound toggles; Space spins.
- Math in `src/cluster/math.ts` (symbol weights, cluster pays and one `PAY_SCALE` knob). `npm run sim:cluster`: **95.5% RTP**, hit frequency 38%, 1.25 cascades per winning spin (longest seen 8), biggest win 114× in 1M spins.
