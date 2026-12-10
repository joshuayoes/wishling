# Wishling

<p align="center">
  <img src="docs/images/welcome.jpg" width="320" alt="Wishling welcome screen: Pip waving at the garden gate">
</p>

**Turn a New Year's resolution into a little pet.** You plant a wish ("walk 10,000 steps a day"), an egg hatches into **Pip**, and Pip lives or dies by whether you keep it. Keep the wish and Pip thrives. Break it and Pip wilts, dies, gets a grave, and the *Backyard Gazette* runs an obituary you can share.

Built in one day for a live Expo challenge by team **No Sleep Til Tokens** (Josh + Carter). iOS first; Android is untested.

**Core loop:** plant a wish → Pip hatches in a 3D backyard → walk (or check in) to feed Pip → play in the yard → each day is judged → miss too many and Pip dies → grave → Gazette → share → make a new wish.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/images/shot-plant-a-wish.jpg" width="200" alt="Plant a wish"><br><sub><b>1. Plant a wish</b><br>The camera starts on the egg</sub></td>
    <td align="center"><img src="docs/images/shot-connect.jpg" width="200" alt="Connect your walk"><br><sub><b>2. Connect your walk</b><br>Only asks for what the wish needs</sub></td>
    <td align="center"><img src="docs/images/shot-hatch.jpg" width="200" alt="Egg hatching"><br><sub><b>3. Hatch</b><br>The wish decides the species</sub></td>
    <td align="center"><img src="docs/images/shot-yard-thriving.jpg" width="200" alt="Thriving yard"><br><sub><b>4. The yard</b><br>Thriving: steps feed Pip</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/shot-yard-fading.jpg" width="200" alt="Fading pet"><br><sub><b>5. Fading</b><br>A "stop drinking soda" Wish Sprout</sub></td>
    <td align="center"><img src="docs/images/shot-grave.jpg" width="200" alt="Grave"><br><sub><b>6. Gone</b><br>The grave comes first</sub></td>
    <td align="center"><img src="docs/images/shot-gazette.jpg" width="200" alt="Backyard Gazette obituary"><br><sub><b>7. The Backyard Gazette</b><br>An obituary you can share</sub></td>
    <td></td>
  </tr>
</table>

---

## Contents

- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Run it on your iPhone](#run-it-on-your-iphone)
- [Daily commands](#daily-commands)
- [Project map](#project-map)
- [Demo tools](#demo-tools)
- [Cloud simulators (EAS)](#cloud-simulators-eas)
- [Gotchas we hit](#gotchas-we-hit)
- [Further reading](#further-reading)

Our own docs:

- [docs/architecture.md](docs/architecture.md): how the pieces fit together.
- [docs/build-log.md](docs/build-log.md): what we built on challenge day, how, and why.
- [docs/design.md](docs/design.md): the original technical spec.
- [docs/demo-script.md](docs/demo-script.md): the 3-minute stage demo.

---

## Quick start

You need a Mac for iOS.

**Prerequisites**

| Tool | Why | Get it |
|---|---|---|
| Node.js (LTS) + npm | Runs the JavaScript tooling | <https://nodejs.org> |
| Xcode | iOS Simulator and native builds | Mac App Store, then open it once to install the iOS platform |
| An Expo account | Cloud builds and cloud simulators (optional for local work) | <https://expo.dev/signup> |

**Run in the iOS Simulator**

```bash
npm install
```

```bash
LANG=en_US.UTF-8 npx expo run:ios
```

The first run takes a few minutes: it generates the native `ios/` project, installs CocoaPods and compiles the app. After that, the app connects to **Metro**, the JavaScript dev server, and code changes appear instantly (Fast Refresh).

On later days you usually only need the dev server, since the app is already installed:

```bash
npx expo start
```

Then press `i` to open it in the Simulator.

**Why not Expo Go?** Expo Go is a sandbox app that only contains Expo's bundled native code. Wishling uses a **development build** ("dev client"): our own debug build of the app that includes the native modules we need (`expo-sensors` for steps and tilt, `expo-audio`, `react-native-view-shot` for the share image, `expo-sqlite`, and the DOM component that runs the 3D scene), and loads JavaScript from Metro just like Expo Go does. Docs: [development builds](https://docs.expo.dev/develop/development-builds/introduction/).

**When do I need to rebuild?** Only when native code changes: adding a library with native code, changing `app.json` plugins, permissions or the icon. Plain TypeScript/React changes never need a rebuild.

---

## Run it on your iPhone

Steps, motion and haptics only really work on a phone. Two ways:

### Option A: build with Xcode (free, what we did)

1. **Sign in to Xcode with your own Apple ID** (Xcode → Settings → Accounts). A free **personal team** is enough. Use your own personal team, never a company team you don't own.
2. **Enable Developer Mode** on the phone: Settings → Privacy & Security → Developer Mode → on, then restart. Plug the phone into the Mac and tap **Trust**.
3. **Set your team.** Put your team ID in `app.json` → `expo.ios.appleTeamId`, or pass `DEVELOPMENT_TEAM=<your team id>` to `xcodebuild` as below.
4. **Generate the native project** (only needed once, or after native changes):

   ```bash
   LANG=en_US.UTF-8 npx expo prebuild -p ios
   ```

5. **Build and install.** Find your phone's ID with `xcrun devicectl list devices`.

   ```bash
   xcodebuild -workspace ios/Wishling.xcworkspace -scheme Wishling -configuration Debug -destination "id=<DEVICE_ID>" -derivedDataPath ios/build -allowProvisioningUpdates -allowProvisioningDeviceRegistration DEVELOPMENT_TEAM=<YOUR_TEAM_ID> build
   ```

   ```bash
   xcrun devicectl device install app --device <DEVICE_ID> ios/build/Build/Products/Debug-iphoneos/Wishling.app
   ```

6. **Trust your certificate on the phone** the first time: Settings → General → VPN & Device Management → your Apple ID → Trust.
7. **Start Metro and point the app at your Mac.** The phone and Mac must be on the same Wi-Fi.

   ```bash
   npx expo start --dev-client
   ```

   Open the app and pick your Mac from the list, or launch it straight at Metro with a deep link (use your Mac's LAN IP and Metro's port):

   ```bash
   xcrun devicectl device process launch --device <DEVICE_ID> --terminate-existing --payload-url "wishling://expo-development-client/?url=http%3A%2F%2F<MAC_IP>%3A8081" com.joshuayoes.wishling
   ```

Free personal-team builds expire after 7 days; rebuild to renew. If you fork the app under a different Apple ID, you may also need to change `ios.bundleIdentifier` in `app.json`.

### Option B: EAS cloud build (no Xcode needed)

[EAS Build](https://docs.expo.dev/build/introduction/) builds the app on Expo's servers. Profiles live in `eas.json`:

| Profile | What it makes |
|---|---|
| `development` | Dev client for a real device (needs a paid Apple Developer account for device signing) |
| `development-simulator` | Dev client for the iOS Simulator |
| `preview-simulator` | Self-contained Simulator build with the JS bundled in, demo controls on |

```bash
npx eas-cli@latest build -p ios --profile development-simulator
```

---

## Daily commands

```bash
npm run lint        # ESLint via expo lint
```

```bash
npm run typecheck   # tsc --noEmit
```

```bash
npm test            # Jest: domain logic, step detector, sound cues, etc.
```

```bash
npx expo-doctor     # checks dependency versions and config
```

```bash
npx expo install <package>   # always use this to add packages: it picks SDK-compatible versions
```

Run lint, typecheck and tests before you merge anything.

---

## Project map

```
src/
  app/          Screens. Expo Router: every file is a route, _layout.tsx files are navigators.
    index.tsx         Sends you to setup or to your pet
    setup/            Wish → connect (permissions) → name → hatch, over one shared 3D yard
    pet/[id].tsx      The yard: Pip, the stats sheet, play, demo controls
    funeral/[id].tsx  The Backyard Gazette obituary and Share
    demo-seed.tsx     Dev-only deep link that creates a pet in any life state
  domain/       Pure TypeScript logic with Jest tests. No React. Health ledger, wish reading,
                species/look, play rules, step detection, obituary facts, share caption.
  state/        zustand stores (pet, clock, setup draft, welcome), persisted to SQLite.
  hooks/        Sensors and clocks: live steps, device tilt, today's steps, simulated now.
  services/     Side effects: haptics, Gazette share image, on-device eulogy, death watcher.
  components/   React Native UI. PipStage.tsx hosts the 3D scene.
    PipStageDom.tsx   'use dom' component: the 3D scene runs in a web view inside the app.
  scene/        The react-three-fiber (three.js) backyard: Pip, egg, tombstone, props, camera.
  audio/        Yard sound cues and playback (expo-audio).
  theme/        Colours, type (Fredoka), spacing.
assets/         Images, the app icon, the welcome screen art, yard sound WAVs.
scripts/        generate-yard-sounds.mjs: regenerates the synthesised yard sounds.
docs/           Architecture, build log, design spec, demo script.
```

`ios/` and `android/` are **generated** from `app.json` by `npx expo prebuild` ([Continuous Native Generation](https://docs.expo.dev/workflow/continuous-native-generation/)). They're git-ignored. Never edit them by hand: change `app.json` or a config plugin instead.

---

## Demo tools

These exist so a week of Pip's life fits in a 3-minute demo. They appear in dev builds, and in builds made with `EXPO_PUBLIC_DEMO_CONTROLS=1` (the `preview-simulator` profile sets it).

In the yard:

| Control | Where | What it does |
|---|---|---|
| **⏩ Skip a day** | Yard toolbar | Moves the app's clock forward one day and fills the skipped day with a short scripted step count, so a step wish counts it as broken (−20). |
| **Long-press the steps counter** | Stats sheet | "Pantomimes" a walk: the counter races to 10,000 and Pip eats. |
| **Start over (demo)** | Stats sheet | Deletes the pet, resets the clock, returns to setup. |

**Seed link:** open a pet already in a given state, with no setup. Useful for screenshots and cloud simulators.

```
wishling://demo-seed?wish=<goal>&intent=start|stop&name=<name>&state=thriving|hungry|starving|dying|dead
```

Example, from a Mac with the Simulator running the app:

```bash
xcrun simctl openurl booted "wishling://demo-seed?wish=walk%2010%2C000%20steps%20a%20day&intent=start&name=Pip&state=hungry"
```

It replaces the current pet, skips the welcome screen, and lands on the yard (or the grave for `dead`).

---

## Cloud simulators (EAS)

Expo can run the iOS Simulator in the cloud and stream it to a browser, so someone without a Mac can try the app. We used this for parallel previews and for a wall of 8 different pets.

1. Build a Simulator dev client (once): `npx eas-cli@latest build -p ios --profile development-simulator`.
2. Start a cloud simulator from that build, with a shareable link:

   ```bash
   npx eas-cli@latest simulator -p ios --build-id <BUILD_ID> --public-link
   ```

3. For a dev client, run Metro with a tunnel so the cloud simulator can reach your Mac:

   ```bash
   npx expo start --dev-client --tunnel
   ```

4. List and stop sessions when you're done. They cost account minutes while they run.

   ```bash
   npx eas-cli@latest simulator:list --non-interactive
   ```

   ```bash
   npx eas-cli@latest simulator:stop --id <SESSION_ID> --non-interactive
   ```

- **`--public-link` gives control of the simulator to anyone with the link.** Share it only with the people who need it, never publicly.
- Our account runs **at most 8 cloud simulators at once**; extra ones just never start.
- Sessions end on their own after their max duration (we used 110 minutes).

---

## Gotchas we hit

- **CocoaPods fails with an encoding error.** Prefix iOS builds with `LANG=en_US.UTF-8`.
- **Resetting the Motion & Fitness permission** (to see the iOS prompt again) means **deleting and reinstalling the app**. That also wipes the pet.
- **Icon or splash changes** need `npx expo prebuild -p ios` and a native rebuild; Fast Refresh won't pick them up.
- **`ios/` is generated.** Hand edits get overwritten on the next prebuild.
- **Each `PipStage` is its own web view.** The setup flow and the yard screen each load the 3D scene from scratch, which causes a brief flash after the hatch. See [docs/build-log.md](docs/build-log.md#known-issues-and-next-steps).
- **Share is missing in older dev-client builds.** The Gazette Share button needs `react-native-view-shot`, which only exists in builds made after it was added. It hides itself when the module isn't there.
- **`eas simulator:stop` needs `--id <id>`**, not a bare ID.
- **The Simulator has no pedometer and no felt haptics.** Use the long-press pantomime for steps; every haptic also has a visual cue.
- **Yard sounds respect the silent switch.** No sound? Check the ringer.

---

## Further reading

Expo moves fast; use docs that match our SDK version (**SDK 58**, see `package.json`).

- [Expo docs for SDK 58](https://docs.expo.dev/versions/v58.0.0/)
- [docs.expo.dev/llms.txt](https://docs.expo.dev/llms.txt): an index of all Expo docs, handy for AI assistants too
- [Development builds](https://docs.expo.dev/develop/development-builds/introduction/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [DOM components (`'use dom'`)](https://docs.expo.dev/guides/dom-components/)
- [EAS Build](https://docs.expo.dev/build/introduction/)
- [EAS Update](https://docs.expo.dev/eas-update/introduction/): ship JS changes over the air without a rebuild
- [Running on a device](https://docs.expo.dev/get-started/set-up-your-environment/)
- [react-three-fiber](https://r3f.docs.pmnd.rs/)
- [AGENTS.md](AGENTS.md): instructions for AI coding agents working in this repo
