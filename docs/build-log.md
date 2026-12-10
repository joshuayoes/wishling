# How we built Wishling

**Bottom line:** on 2026-12-09, team **No Sleep Til Tokens** built and demoed Wishling in one day for a live Expo challenge. Josh drove the build with Claude Code acting as a coordinator over many parallel subagents; Carter owned the product and design, prototyped in his own repo, and contributed the icon, welcome screen and sounds. The demo went well.

---

## Team and roles

| Who | Owned |
|---|---|
| **Josh** | Tech spec ([design.md](design.md)), this canonical repo, builds, the phone used on stage, merging |
| **Carter** | Product spec and mockups, the 3D backyard prototype (react-three-fiber), the per-day health ledger rules, tilt-to-pan, the app icon and splash colour, the garden welcome screen, the yard sounds |

---

## How we worked

**Claude Code as coordinator.** Josh's main Claude Code chat planned, reviewed screenshots and diffs, merged to `main`, and updated the phone. It didn't write features itself; it handed each one to a **subagent**.

**One git worktree per subagent.** Each subagent got its own [git worktree](https://git-scm.com/docs/git-worktree) (a separate checkout of the repo on its own branch, under `.claude/worktrees/`, which is git-ignored). That let five or six features be built at once without stepping on each other. The coordinator reviewed each branch and merged it.

**Cloud simulators for parallel previews.** Several subagents each needed a running app at the same time, more than one Mac's Simulator could handle, so they used **EAS cloud simulators** streamed to a browser (see the README). Carter could tap through a preview link from his own laptop before anything was merged. Later the same setup ran a wall of 8 different pets for a second demo (the account's cap is 8 at once).

**Generated mocks to pick a look.** Using image generation, we made a contact sheet of "playful" alternatives (A, B, C…) for each key screen from Carter's original mockup, then picked **A for every screen** and had a subagent match the real UI to them, compared side by side on a cloud simulator. The mock images (~92 MB) are kept out of git in `docs/mocks/`.

**Testing on a real phone.** Steps, motion and haptics only make sense on a device, so Josh ran a dev build on his iPhone loading code from a Metro server on his Mac. Merging to `main` and fast-forwarding that server hot-reloaded the phone with no rebuild. Rebuilds were only needed for native changes (the icon). To show the real iOS Motion prompt on stage, we reinstalled the app right before going on, which is the only way to reset that permission.

**Porting from Carter's prototype.** Carter iterated quickly in his own repo. We pulled ideas in by reading his commits and porting them, rather than merging his repo: the 3D backyard, the health ledger, tilt-to-pan, the welcome screen, the icon, and the sounds.

---

## Key decisions, and why

| Decision | Why |
|---|---|
| **3D yard in an Expo DOM component** | Carter's prototype was react-three-fiber on the web. `'use dom'` let us run it nearly unchanged inside the native app instead of rewriting it for native 3D. Cost: the scene can't call native modules, so haptics and sound go over a props bridge. |
| **Health is replayed, never stored** | One pure function decides health from what happened each day. Easy to test, impossible to get out of sync, and the time-skip demo control is just a clock offset. |
| **Playful UI, mock A everywhere** | The first build looked like stock iOS. Carter's mockup was rounder and warmer (Fredoka font, organic shapes). |
| **Animated hatch and an egg close-up** | The hatch is the emotional beat of setup, so the camera frames the egg during setup and the egg wobbles, cracks and bursts. |
| **Play raises health a little** (+2 per kind, +6 a day) | Playing should feel rewarding, but it mustn't replace keeping the wish, so it's capped, today-only, and never prevents death. |
| **Death goes to the grave first**, then the Gazette | Seeing Pip fall, a pause, then the grave lands harder than jumping straight to a newspaper. "Read their story" is an option, not automatic. |
| **Share the Gazette as an image, with an X caption** | An image travels on every social app. The caption fits in 280 characters so it posts to X as-is. Clutter share actions are hidden. |
| **Dropped the typewriter effect and the "written on-device" badge** | Both distracted from the obituary itself in rehearsal. |
| **Tilt the phone to look around** | Carter's prototype had it, and it felt intuitive on a phone. |
| **3D polish: only soft shadows + Pip polish** | A fuller "dusk" grade made a dying Pip look muddy brown, so we kept just the parts that clearly helped. |
| **Sounds over the yard-event bridge** | The same event that triggers a haptic now also plays Carter's sound, so they always line up. Silent during setup, the hatch and death. |
| **Accelerometer + pedometer for live steps** | The pedometer alone updates every few seconds, which looked broken on stage. The accelerometer counts each footfall instantly; the pedometer corrects the total. |

---

## Timeline of `main`

The major milestones, oldest first (`git log --oneline main` for everything):

| Commit | Milestone |
|---|---|
| `2ad0d6a` | Expo app scaffolded: Router, strict TypeScript, native modules installed up front |
| `6b86b96` | Domain model: Wishling, derived vitals, step feeding, persisted stores |
| `22da50b` | Setup flow (wish → connect → name) and the pet screen |
| `768f2c4` | Carter's 3D backyard rendering in an Expo DOM component |
| `9d4477d` | Design doc rewritten for the final scope |
| `c1e7f12` | Carter's per-day health ledger (+15 / −20 / 0) |
| `924ae4a` | Backyard Gazette obituary, on-device eulogy with template fallback |
| `920226e` | Carter mockup pass: setup cards over the yard, backyard sheet |
| `3eeb8cf` | Each wish gets its own Pip look |
| `c62b7a6` | Playful styling: Fredoka, theme tokens, squishy pills |
| `a11d59f` | Interactive yard play from Carter's prototype |
| `62d9ef2` | Calmer pop-ins, fall-and-pause before the Gazette, simpler Gazette type |
| `92a58e8` | Live walking counted instantly |
| `6144bf9` | UI matched to playful mock A |
| `7bb1d89` | 3-minute demo talk track |
| `c502009` | Tilt to look around |
| `a331934` | Death lands on the grave; shareable Gazette image |
| `ead3ff8` | Animated hatch, egg close-up camera, play raises health |
| `843dec3` | Soft shadows and Pip polish |
| `6460d78` | X-ready share text |
| `badeb25` | Carter's app icon and splash colour |
| `46a83ac` | Carter's garden welcome screen |
| `0b58dd9`, `babaa7c` | Carter's yard sounds |
| `3a6a621` | Demo seed link (any pet, any life state) |

---

## Known issues and next steps

- **A brief flash after the hatch.** Setup and the yard screen each mount their own `PipStage`, and every `PipStage` is a separate web view that loads the 3D scene from scratch. For a moment after setup hands over, the new one is blank blue. Planned fix: keep the setup screen (and its live yard) on top until the yard screen's scene reports its first frame (`onFps`), then crossfade over about 250 ms, starting the yard camera from the same egg close-up. A bigger alternative is one shared `PipStage` above both screens.
- **3D "dusk" colour grade** was tried and not merged (it muddied a dying Pip). Only shadows and Pip polish shipped.
- **Game-feel animation ideas** (squash and stretch, anticipation, particles and so on) were researched and deferred.
- **Instagram Stories sharing** needs a Facebook App ID, which one of us must create. The generic share sheet works without it.
- **Sounds** are only verified on the Simulator through logs; listen on a device with the ringer on.
- **Mock images** (~92 MB in `docs/mocks/`) are kept out of git. Store them elsewhere if they matter.
- **Android** was never tested.
