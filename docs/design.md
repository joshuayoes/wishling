# Wishling — Technical Design

> Technical spec for the 4-hour live Expo challenge, by team **No Sleep Til Tokens** (EAS account `web-dev-challenge-3`). **Josh builds and owns this tech spec; this repo is canonical.** Carter owns the product spec and advises. Items marked **(product — Carter to confirm)** depend on product calls.

You make a wish ("start: walk 10,000 steps a day") and it hatches a pet, **Pip**. Pip eats when you keep the wish: a manual check-in, or hitting the daily step goal. Neglect it and Pip wilts, then dies, and the app holds a celebration of life with an on-device AI eulogy. **One pet.** More pets are a stretch; location-based wishes are on the roadmap. The on-stage demo is **5 minutes, heavily scripted**, and starts with the setup flow.

---

## 1. Decisions

### 1.1 Runtime, builds & sharing
- **Development build (`expo-dev-client`) in the iOS Simulator** is where we develop and demo. Android is not demoed. Expo SDK 58, RN 0.88, React 19.3, New Architecture, React Compiler, typed routes.
  - Local: `LANG=en_US.UTF-8 npx expo run:ios`. Without the UTF-8 locale, CocoaPods fails with an encoding error on this machine.
  - **Simulators per agent:** one local simulator when one is enough; when parallel agents each need an app, give each its own EAS cloud simulator. Never two agents on one simulator.
- **Identity:** bundle ID **`com.joshuayoes.wishling`**, scheme `wishling://`. EAS project **`@web-dev-challenge-3/wishling`** (https://expo.dev/accounts/web-dev-challenge-3/projects/wishling).
- **Signing:** Josh's **personal Apple team `S5R9FYJUW9`** (`ios.appleTeamId`). **Never the Infinite Red team (`L7YNDPLSEB`).** Simulator builds are unsigned, so this only matters on a device.
- **EAS profiles** (`eas.json`): `development-simulator` (dev client), `development` (device dev client), `preview-simulator` (JS bundled, no Metro).
- **Cloud checkpoints for Carter** (after build steps 3, 5, 7): `eas build -p ios --profile preview-simulator`, then `eas simulator -p ios --build-id <id> --public-link`. Carter plays in a browser.
- **Optional device:** Josh's iPhone 15 Pro, for felt haptics and `expo-ai`. First use needs a personal-team development certificate (Xcode creates it once the personal Apple ID is signed in to Xcode) and Developer Mode on the phone.
- **Simulator consequences:**
  - **Haptics can't be felt.** Every haptic beat also needs a visual cue (pulse, flash, shake).
  - **No pedometer data.** The connect screen offers "Use demo steps", backed by a simulated step source (§1.3).
  - **No camera.** The 📷 check-in uses the library picker; seed it with `xcrun simctl addmedia booted <photos>`.
  - **The on-device eulogy needs Apple Intelligence** on the host or device; otherwise the template runs.
- **Native modules are installed up front** (`expo-sensors`, `expo-haptics`, `expo-notifications`, `expo-image-picker`, `expo-file-system`, `expo-audio`, `expo-sqlite`, `expo-ai`, three/r3f). Everything after is JS-only Fast Refresh.
- **`expo-ai` 0.3.0** (Expo's experimental Apple Foundation Models package, pinned): `generateAsync(prompt, { instructions, deadline })`, iOS 26+ at runtime.
- TypeScript `strict`. Descriptive type names (no single-letter generics). `Array<Type>`, never `Type[]`.

### 1.2 Data model as built: store facts, derive everything
`src/domain/wishling.ts`. Health is never stored; a pure function replays it from check-ins, step records and the simulated clock (Carter's "review evidence" loop).

```ts
type Wish = { intent: 'start' | 'stop'; goal: string };   // demo: { intent: 'start', goal: 'walk 10,000 steps a day' }
type CheckIn = {
  at: number;                                   // simulated epoch ms
  source: 'manual' | 'steps' | 'photo' | 'slip'; // 'slip' = "I slipped" on a stop wish
  stepCount?: number;
  note?: string;
  photoUri?: string;
};
type DailyStepRecord = { dayStartMs: number; steps: number }; // evidence: makes a short day "violated", not "missing"
type Wishling = {
  id: string;
  name: string;                                 // any name the user types
  wish: Wish;
  species: 'pip';
  createdAt: number;
  checkIns: Array<CheckIn>;
  dailySteps: Array<DailyStepRecord>;           // one per day, larger count wins
  playDays?: Array<{ dayStartMs: number; kinds: Array<'pet' | 'fetch' | 'apple' | 'swing'> }>; // yard play per (simulated) day
  diedAt: number | null;                        // stamped once, never cleared
  eulogy: string | null;                        // pre-warmed text
  eulogySource: 'onDevice' | 'template' | null;
};
type DayOutcome = 'fulfilled' | 'violated' | 'missing';
type WishlingVitals = {
  health: number;                               // 0–100
  hunger: number;                               // 100 − health
  daysSinceFed: number;
  lifeState: 'thriving' | 'hungry' | 'starving' | 'dying' | 'dead';
  stage: 'egg' | 'baby' | 'adult' | 'elder';
  todayStatus: 'fulfilled' | 'violated' | 'pending';
  timesFed: number;                             // fulfilled days
  longestStreakDays: number;                    // consecutive fulfilled days
  ageDays: number;
};

function deriveWishlingVitals(wishling: Wishling, simulatedNow: number): WishlingVitals; // src/domain/vitals.ts
function classifyDays(wishling: Wishling, simulatedNow: number): Array<{ dayStartMs: number; outcome: DayOutcome; steps?: number }>; // for the obituary
function hungerToSceneCondition(vitals: WishlingVitals): { hunger: number; isDead: boolean }; // hunger = (100 − health) / 100, feeds PipStage
```

- **Death is permanent.** `hasNewlyDied()` triggers the death watcher; `markDead()` stamps `diedAt` = **the end of the day that took health to 0** (or the moment of a fatal slip today), not "now", so dates stay honest after a big time-skip. Once dead, all stats freeze.
- **Stores** (`src/state/`): `useClockStore` (`skipOffsetMs`, `simulatedNow()`, `skipDays`, `reset`) and `useWishlingStore` (`wishling | null`, `stepMode`, `adopt`, `checkIn`, `reportSlip`, `recordDailySteps` (alias `applySteps`), `syncSteps`, `recordPlay`, `markDead`, `setEulogy`, `seedDemo`, `reset`).
- **Play treat** (`src/domain/play.ts`): yard play (petting, fetch, an apple, the swing) lifts health **+2 per different kind today, at most +6**, shown as a "+2 ❤️" float. It's a lift for the rest of today only and is never banked into the ledger, so it can't change when Pip dies (banking would let a presenter who plays after the demo walk push death to skip 6). A slip spoils it, and a Pip below 40 health won't play at all, so play can't rescue a starving pet. Both persist via Zustand `persist` → `expo-sqlite/kv-store`; the pet store is at version 2 (v1 pets get `dailySteps: []`).
- **Demo seed:** `createDemoWishling()` gives Pip a 5-day streak at health 100.

### 1.3 Simulated time, the health ledger & steps
- `simulatedNow = Date.now() + skipOffsetMs`. A dev **time-skip** control (+1 day, +1 week, fast-forward at 1 real s = 6 simulated h, Reset). Fast-forward **auto-pauses at "dying"** so the death is deliberate.
- **One period = one local day.** Each finished day since hatching is judged:

| Wish | Fulfilled | Violated | Missing |
|---|---|---|---|
| start ("walk 10,000 steps") | any manual/photo/steps check-in, or recorded steps ≥ 10,000 | steps recorded but < 10,000, no check-in | no steps recorded, no check-in |
| stop ("stop doomscrolling") | no `'slip'` that day | a `'slip'` check-in | — |

- **Today** counts only once it's decided: a start wish the moment it's fulfilled (instant reward), a stop wish the moment you slip. Otherwise it's `pending`.
- **Health** starts at **60**. Fulfilled **+15** (cap 100), violated **−20**, missing **±0**. Dead at **≤ 0**. On top, today's play treat (up to +6, gone at midnight; see §1.2).
- **Steps** (`src/domain/steps.ts`): `DAILY_STEP_GOAL = 10_000`. `applyDailySteps()` records the day's total (keeping the larger count, so a backfill never erases the pantomimed walk) and adds a `'steps'` check-in at **noon** when the goal is met; 9,999 doesn't count. After a time-skip, `syncStepsBetween()` backfills every finished day.
- **Step sources** implement `DailyStepSource.getStepsForDay(dayStart, dayEnd)`: expo-sensors `Pedometer` on a device, `createSimulatedStepSource(script)` on the Simulator and in the demo. The demo script scripts no goal days: the goal is reached by the **pantomimed walk**, and every other day is a deterministic short day of 2,000–3,999 steps.

| Health | `lifeState` | Visual (3D) |
|---|---|---|
| 70–100 | thriving | bouncy, wanders |
| 40–69 | hungry | slower, HUD yellow (a fresh hatch starts here at 60) |
| 20–39 | starving | droop + greying, HUD orange |
| 1–19 | dying | sits, heavy grey, ears down, heartbeat haptic |
| ≤ 0 | dead | rolls over, ✕ eyes → funeral |

**Demo arc** (tested in `stepSync.test.ts`): hatch + pantomimed walk → 75 thriving. Each "Skip a day" closes the previous day: skip 1 → 75 (hatch day fulfilled), skip 2 → 55 hungry, skip 3 → 35 starving, skip 4 → 15 dying, skip 5 → dead. Playing in the yard only lifts the current day (e.g. 75 → 81 right after the walk), so the arc and the death on skip 5 are unchanged (tested in `play.test.ts`). Missing days (manual mode, no check-in) never hurt Pip.

Stage from age: egg → baby at 1 day, adult at 14, elder at 60.

### 1.4 Screens & navigation (Expo Router, one Stack)
```
src/app/
  _layout.tsx         Stack + time-skip control + DeathWatcher + notification handler
  index.tsx           launch gate: no wishling → setup/wish; else → pet/[id] (or memorial state if dead)
  setup/wish.tsx      start/stop toggle, goal prefilled "walk 10,000 steps a day"
  setup/connect.tsx   Pedometer permission; unavailable/denied → "Use demo steps"
  setup/name.tsx      name prefilled "Pip" → Hatch → adopt() → pet/[id]
  pet/[id].tsx        Pip's yard (PipStage), HUD: hunger, state, streak, steps today, Feed (+📷)
  funeral/[id].tsx    fullScreenModal: celebration of life
```
- **DeathWatcher** in the root layout pushes `/funeral/[id]` from any screen when `hasNewlyDied()`.
- **Notification tap** → `pet/[id]`.
- **Funeral exits:** *Rest in peace* → the **memorial state** (Pip's yard with a tombstone, "Make a new wish" → `setup/wish`). *Try again* → `setup/wish` prefilled with the old wish. **The memorial is not designed yet.**
- **First to cut:** photo check-in and the Memories slideshow.

### 1.5 Rendering: 3D backyard in an Expo DOM component
- Carter's react-three-fiber / three.js N64-style backyard (`src/scene/**`) runs inside an **Expo DOM component** (`'use dom'`, WebGL in a WKWebView) using the **web** `@react-three/fiber` entry. No expo-gl.
- **The app's only renderer API is `PipStage`** (`src/components/PipStage.tsx`): `{ condition: SceneCondition; cameraMode: 'yard' | 'pip' }`, fed by `hungerToSceneCondition(vitals)`. `PipStageDom.tsx` is the DOM wrapper. Swapping renderers never touches callers.
- Decay is continuous from `hunger`: AI slows, Pip sits at ≥0.6, grey tint, body slump, ear droop, flattening mouth, heavy eyelids. Dead: ✕ eyes, rolled onto its side. Camera modes: follow Pip (portrait radius) and the whole yard. Drag-to-orbit works through the scene's web pointer handlers.
- **Why:** expo-gl + r3f/native never rendered the full scene on the iOS Simulator (under 1 fps, blank), and expo-gl is documented as not working well on simulators (expo-three README; r3f discussion #3064). That would break both our dev loop and Carter's cloud previews. DOM components: **60–61 fps** on the Simulator, **4–6 s cold start** in dev. It should also run on EAS cloud simulators (plain WebGL); not yet verified.
- **Rule:** native code imports only **types** from `src/scene/**`. Importing a value pulls r3f into the native bundle and breaks it.
- **Known polish:** the HUD sits under the status bar; the HUD happiness bar must follow the condition; a harmless "Unable to find the 'DomWebView' view" race on mount is filtered from LogBox.
- **Fallbacks, in order:** (1) `react-native-webgpu` ≥0.27 + `three/webgpu` + r3f, shadows off first (directional-shadow crash risk, issue #333); (2) the old 2D layered diorama: generated background plates with no pet, Pip as separate pose PNGs, a code-drawn contact shadow, and decay via grey overlay plus droop. The 2D plan is a last resort only.

### 1.6 Interactions
- **Feed (check-in):** `notificationAsync(Success)` haptic plus a visual pulse; Pip perks up.
- **📷 Proof-of-life check-in** (cuttable): `expo-image-picker`; the photo is copied with `expo-file-system` onto `CheckIn.photoUri`.
- **Petting:** tap Pip → cheer animation and `selectionAsync` haptic. It doesn't affect health.

### 1.7 Death & celebration of life (`funeral/[id].tsx`, ~30 s, fully scripted)
1. Fade to black, `Heavy` haptic, the heartbeat stops.
2. Portrait of Pip (dead pose) with name, wish, and simulated dates.
3. Life stats count up: days lived, times fed, longest streak, last fed N days ago.
4. **Memories slideshow** of check-in photos (cuttable).
5. Eulogy types out line by line, with a "✨ written on-device" badge when the AI path was used.
6. Ghost floats up and fades.
7. **Rest in peace** → memorial state. **Try again** → `setup/wish` prefilled.

Audio: `expo-audio`, a short organ sting with `playsInSilentMode: true`. The sequence works silent.

### 1.8 On-device AI: eulogy only
- **Engine:** `expo-ai` `generateAsync(prompt, { instructions, deadline: 8000 })`, after an availability check.
- **Prompt inputs:** name, wish, days lived, times fed, longest streak, steps history highlights, last check-in note. The ask: 4 sentences, warm and funny, roasting gently.
- **Pre-warm** at **dying** and cache via `setEulogy(text, source)`. The funeral never waits on the model.
- **Fallback:** `composeTemplateEulogy(wishling, vitals)`, deterministic, from the same stats; used if the model is unavailable, errors, or exceeds 8 s. A hidden dev toggle forces the template.

### 1.9 Scripted demo: "Life Gets In The Way" (Tier 0)
Fired by a hidden trigger (long-press on the time-skip control). Data-driven:

```ts
type ScriptedBeat = {
  advanceDays: number;
  toast: string;                                  // "Week 3: caught the flu 🤧"
  dailySteps: Array<number>;                      // simulated steps for the skipped days, e.g. [3_100, 900]
  notification?: { title: string; body: string };
};

const lifeGetsInTheWay: Array<ScriptedBeat>;      // src/demo/lifeGetsInTheWay.ts
```

Each beat advances the clock and feeds its steps through `applyDailySteps`, so Pip starves because the step goal keeps falling short. Pip reaches dying (the eulogy pre-warms), then dies on cue. Identical on every rehearsal.

### 1.10 Notifications: in (local only)
`expo-notifications` fires local notifications on the scripted beats ("🥺 Pip misses you" → "Pip only got 900 steps" → "Pip is fading…"), shown as **foreground banners** via `setNotificationHandler({ shouldShowBanner: true, … })`. If permission is denied, an in-app toast shows the same text. Grant permission in rehearsal, never on stage.

### 1.11 Widgets: out
A widget needs a separate target, an App Group, and a rebuild, and only shows if you leave the app mid-demo. Post-hour-3 stretch, below Tier 1.

### 1.12 Audience: Tier 1 mourners (gated stretch) (product — Carter to confirm)
- Audience members scan a QR code (shown while Pip is dying), enter a first name, **light a candle 🕯**, and optionally leave one line of remembrance.
- Candles appear live on the funeral screen; the best lines float up under the eulogy. Mourners can't change the outcome, and an empty room still works.
- **Stack:** Expo Router **web** page + **API route** on **EAS Hosting**, a small KV/DB for candles, and the phone polls every 2 s. Length cap + basic word filter.

### 1.13 Expo modules by feature
| Feature | Modules |
|---|---|
| Navigation, web, API routes | `expo-router`, EAS Hosting |
| Dev build | `expo-dev-client` |
| Persistence | `expo-sqlite` (`kv-store`) + `zustand` |
| Steps | `expo-sensors` (`Pedometer`) + simulated step source |
| 3D | Expo DOM components (`'use dom'`), `three`, `@react-three/fiber` (web entry) |
| Haptics | `expo-haptics` |
| Notifications | `expo-notifications` |
| Photo check-in | `expo-image-picker`, `expo-file-system`, `expo-image` |
| Funeral audio | `expo-audio` |
| Animation / gestures | `react-native-reanimated`, `react-native-gesture-handler` |
| Eulogy | `expo-ai` |
| Tests | `jest-expo` |

---

## 2. Build order (one commit per step)

**Rule:** the demo works end to end by **2:00**. Everything after adds wow on top and can be cut. Development runs through subagents, each on its own worktree branch and its own simulator; the main chat reviews and merges.

| # | Commit | Done when | Status |
|---|---|---|---|
| 0 | Pre-stream: icon + funeral art, Apple Intelligence, notification permission | assets in repo | — |
| 1 | `chore: scaffold expo app …` + simulator profiles | dev build launches | ✅ done |
| 1b | `chore: rename to Wishling, link EAS project, add pedometer` | `com.joshuayoes.wishling` builds | ✅ done |
| 2 | `feat(domain): Wishling model, derived vitals, step feeding, persisted stores` | 44 jest tests green | ✅ done |
| 3a | `spike(3d): render Carter's backyard in an Expo DOM component` | 60 fps on the Simulator | ✅ done |
| 3b | `feat: setup flow (wish → connect → name) and pet screen` | hatch Pip, see HUD + yard | 🔄 in progress |
| 4 | `feat: feed check-in, steps auto-feed, time-skip control` | watch Pip wilt and revive | |
| 5 | `feat: death watcher and funeral v1 with template eulogy` | **🎯 full demo loop works** | |
| 6 | `feat: life-gets-in-the-way script and local notifications` | one long-press → scripted death | |
| 7 | `feat: on-device eulogy with pre-warm and fallback` | ✨ badge shows (device or AI-enabled host) | |
| 8 | `feat: photo check-ins and funeral memories` | slideshow plays | |
| 9 | `feat: memorial state, petting, funeral audio, HUD polish` | | |
| 10 | **Code freeze**, rehearse the 5-min script twice | | |

**Gates**
- Step 5 not done by **2:15** → cut steps 8 and 9 (keep the memorial as a plain tombstone + button).
- Tier 1 mourners start only if steps 6–8 are done by **2:50**. They replace step 9.
- Cloud-simulator checkpoint links for Carter after steps 3b, 5 and 7.
- Rehearsal at 3:30 is non-negotiable.

---

## 3. Five-minute demo script (draft)
1. **0:00:** Fresh install. "What's your wish?" → **start: walk 10,000 steps a day**.
2. **0:30:** Connect: explain that Pip eats when you hit 10k steps; choose demo steps on stage.
3. **0:50:** Name it **Pip** → Hatch. The 3D yard appears; Pip wanders, thriving. Orbit the camera.
4. **1:30:** A day with 11,200 steps feeds Pip automatically (haptic + pulse). A manual check-in on a lazy day. +1 week shows aging.
5. **2:15:** "But then… life got in the way." Long-press: flu → deadline → rain; step counts collapse, notifications fire. *(Tier 1: QR code appears, audience joins as mourners.)*
6. **3:15:** Pip greys, slumps, sits, then dies (rolls over, ✕ eyes). The funeral takes over.
7. **3:30:** Celebration of life: stats, memories, on-device eulogy, candles, ghost ascends.
8. **4:30:** Rest in peace → tombstone in the yard. "Make a new wish." End.

---

## 4. Pre-stream asset workflow
3D covers Pip and the yard, so generated images are now mostly the **app icon, splash, and funeral art** (portrait frame, ghost, candle, tombstone if not modelled). The 2D diorama plates and Pip pose sheet are only needed if we fall back to §1.5 option 2.

This reuses the Codex CLI workflow from prboard (`/Users/josh/Code/prboard/home/.scratch/brand/round2/image-brief.md`):
```bash
python3 ~/.claude/skills/image-gen/scripts/generate.py \
  --ref assets/refs/pip-3d-screenshot.png \
  --size "1:1" --out assets/images/icon-source.png \
  --prompt "<STYLE PREAMBLE> App icon: Pip, the low-poly peach sprout pet, centered, no text…"
```
- Each image takes about 60–140 s; run them in parallel (one Bash call per image, 480 s timeout).
- **Consistency:** one shared style preamble (N64-era low-poly, warm daylight, chunky shapes) plus an **explicit hex palette** taken from the 3D scene. Give every `--ref` a stated role. Say "no text, no UI, no status bar".
- **Post-processing** (`scripts/assets/`): zero out alpha under 16 before trimming (Codex leaves haze), flood-fill any white background to alpha, strip baked-in shadows, then trim and resize.

---

## 5. Open risks
| Risk | Impact | Mitigation |
|---|---|---|
| DOM-component cold start (4–6 s in dev) | Dead air when the yard first appears | Mount `PipStage` early (behind the name screen); measure a release build; show the egg while it loads |
| Native code imports a value from `src/scene/**` | Native bundle breaks | Types-only rule (§1.5); lint override scoped to `src/scene`; review on merge |
| 3D not verified on EAS cloud simulators | Carter can't see the yard | Verify at the first checkpoint; WebGPU or 2D fallback (§1.5) |
| Simulator dev build fails (CocoaPods / Xcode) | Blocks everything | `LANG=en_US.UTF-8`; keep a prebuilt EAS simulator `.app` |
| `expo-ai` is an experimental preview, or no Apple Intelligence | No AI eulogy | Template fallback built first (step 5); force-template toggle; device as backup |
| Pedometer unavailable or permission denied | Steps beat lost | "Use demo steps"; the demo always uses the simulated source |
| Fast-forward overshoots | Pip dies too early | Auto-pause at dying; scripted beats; Reset |
| Stage audio silent | No organ sting | `playsInSilentMode`; works silent; confirm with AV |
| Notification permission denied | Beat lost | Grant in rehearsal; in-app toast fallback |
| Tier 1: Wi-Fi, deploy, KV, abusive text | Audience moment fails | Hard gate at 2:50; pick KV pre-stream; length cap + filter; works with zero mourners |
| 3D polish rabbit-holes | Time sink | Timebox per step; HUD and funeral beat scene tweaks |

## 6. Open questions (product — Carter)
- **Start/stop intent:** copy for "stop" wishes, and how a stop wish is fed (a check-in that you *didn't* do it?).
- **Tier 1 mourners:** in or out, and the mechanic.
- **Memorial:** design of the post-funeral yard and the "Make a new wish" moment.
- **"One pet each":** does that mean the same app on two phones (Josh's and Carter's), or two pets in one app?
