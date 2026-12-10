# Wishling — 3-minute demo script

**Team:** No Sleep Til Tokens (Josh + Carter) · **Device:** Josh's iPhone, venue Wi-Fi

**Bottom line:** Carter's welcome screen → **Start** → plant a wish → Pip hatches → we walk to feed him → we "skip" five days of life → he dies and gets a grave → the Backyard Gazette runs his obituary, written on the phone, and we share it. Then we close on a new wish that hatches a different Pip.

- **Josh drives** the phone. **Carter narrates** and reads the obituary.
- Everything below is in the build on Josh's phone.

---

## 1. Hook (0:00–0:15)

The app opens on Carter's **garden welcome screen**, with Pip waving at the gate. Carter delivers the hook over it; Josh taps **Start** on the last line.

> **Carter:** "Most New Year's resolutions are dead by February. Nobody notices. We thought: what if someone did?"
>
> **Carter:** "Wishling turns your resolution into a little pet. Keep the wish and it thrives. Break it and… well, you'll see."

---

## 2. Beats

| Time | Drives | Tap | Say | Audience sees |
|---|---|---|---|---|
| 0:15 | Josh | Tap **Start** on the welcome screen. Keep **Start doing**, type *Walk 10,000 steps a day* → **Continue** | **Josh:** "Step one: plant a wish. Mine is ten thousand steps a day. Ambitious, I know." | "Plant a wish" card, camera close on the egg in the 3D yard |
| 0:30 | Josh | **Allow** on Motion & steps → iOS prompt → Allow → **Continue** | **Carter:** "It read the wish and asked only for what it needs. Steps, so motion. No location, no camera. That's worked out on the phone." | "Connect your walk": Motion & steps plus Check in by hand, no Location row |
| 0:45 | Josh | Name it **Pip** → **Open the garden gate** | **Josh:** "Every pet needs a name. This one's Pip." | The egg wobbles, cracks and bursts. Pip pops out. A strong hatch buzz. |
| 0:55 | — | — | **Carter:** "Meet Pip, a Trail Sprout. Your wish decides what kind of creature you get." | "Welcome home, Pip!" bubble, Pip / Trail Sprout badge |
| 1:00 | Josh | Stroke Pip, throw the ball, tap the tire swing. Tilt the phone. | **Josh:** "He's a real pet. He likes pets." "Playing helps a little, but it won't feed him." "Tilt the phone and you can look around the yard." | Hearts, ball chase, swing. "+2 ❤️". The camera follows the tilt. **Sounds:** a coo on petting, a swing creak, footsteps as Pip walks. |
| 1:20 | Josh | Pull up the sheet. **Walk 5–6 real steps across the stage.** | **Josh:** "But what he really eats is steps. Watch the counter." | Steps today ticks up with each step, a light buzz per step |
| 1:30 | Josh | **Long-press the steps counter** until 10,000 | **Josh:** "I don't have time for ten thousand on stage, so here's my pantomime of a very productive afternoon." | The counter races to 10,000 → **Thriving · 75**, "Checked in — Pip ate!" |
| 1:40 | Josh | Tap **⏩** once, then again | **Carter:** "Then life happens. Day one, still good. Day two…" | 75 · Thriving → 55 · Hungry |
| 1:50 | Josh | **⏩** again | **Carter:** "Day three. You told yourself you'd walk tomorrow." | 35 · Starving, Pip greys and droops. Pet him: just an ear wiggle. |
| 2:00 | Josh | **⏩** again, **then pause about 10 s** | **Carter:** "Day four. He's not doing great." *(Josh lets the silence sit.)* | 15 · Dying, Pip slumped |
| 2:10 | Josh | **⏩** a fifth time | *(No talking. Let it land.)* | Three heavy heartbeat buzzes. Pip topples over and lies still. A beat. Then the yard with his **gravestone**: "Gone", plus **Read their story** and **Make a new wish**. |
| 2:20 | Josh | **Read their story** | **Josh:** "But Pip doesn't go quietly. He makes the paper." | The Backyard Gazette, with a gravestone photo |
| 2:30 | Carter | — | **Carter:** reads the funniest line aloud. "The phone wrote this, on-device. No server saw Pip's tragic life." | The obituary, Times fed / Best streak / Days lived |
| 2:40 | Josh | **Share** | **Josh:** "And of course you can share your shame." | The Gazette as an image in the iOS share sheet. Tap **X** to show the ready-made post ("RIP Pip the Trail Sprout… #Wishling"), then cancel. |
| 2:45 | Josh | Cancel the post → back to the grave → **Make a new wish** → *jog every morning* → Continue → name → gate | **Carter:** "Different wish, different creature." | A **yellow-green, freckled** Pip hatches, not the tan one |
| 2:55 | — | — | **Both:** "Wishling. Keep your wish alive." | The new pet in the yard |

**If you're behind at 2:00:** skip the closer and end on the Share beat.

---

## 3. Backup plans

| If… | Do this |
|---|---|
| Real steps don't count | Don't wait. Go straight to the **long-press**: "Let's be honest, I was going to pantomime anyway." |
| The AI eulogy is slow | Don't stall at skip 4. The Gazette always has a template eulogy, and it's still funny. The screen doesn't say which one you got, so keep the "on-device" line general if the model may be unavailable. |
| The 3D yard is slow to load | Talk over it with the hook. The cards work before the yard appears. |
| Wi-Fi drops (the phone loads code from Josh's Mac) | If the app is already open, keep going; the loaded app keeps working. If it shows a red error or the dev launcher, switch the phone to Josh's hotspot, reopen Wishling, and keep talking. Rehearse this once. |
| A stray tap (wrong screen, extra skip) | Laugh it off ("he's a fragile guy"). Pull up the sheet → **Start over (demo)** → rerun setup quickly. It takes about 20 s. |
| Pip dies early (extra skip) | Fine, go to the death beat. The story still works. |
| A sound is too loud or wrong | Flip the silent switch and keep going. Haptics still work. |
| Permission prompt doesn't appear | Motion was already allowed. Say "already allowed" and continue. |

---

## 4. Pre-show checklist

- [ ] In the yard: pull up the sheet → **Start over (demo)**. Force-quit and reopen: you should see the welcome screen (it shows once per launch), then "Plant a wish" after Start.
- [ ] Want the real iOS Motion prompt on stage? **Reinstall the app** to reset the permission, the night before, not on stage.
- [ ] Brightness at max, **Do Not Disturb** on, **Auto-Lock: Never**
- [ ] **Ringer switch on** (the yard sounds respect silent mode) and volume up, **System Haptics** on (Settings → Sounds & Haptics)
- [ ] Phone charged and on a charger until you walk up
- [ ] Josh's Mac awake and on the same Wi-Fi, with Metro running (check the app loads)
- [ ] Hotspot ready as the Wi-Fi backup
- [ ] Do one full run 30 minutes before, then **Start over** again

---

## 5. Q&A one-liners

- **What's it built with?** Expo SDK 58 and React Native, one codebase.
- **How does the 3D work?** A three.js scene (react-three-fiber) running inside an Expo DOM component, a web view embedded in the app.
- **Who wrote the obituary?** Apple's on-device Foundation Models via `expo-ai`. It runs offline on the phone, with a template fallback if the model isn't available.
- **How do steps work?** The accelerometer catches each footstep instantly, and the iPhone pedometer corrects the total every few seconds.
- **How does Pip's health work?** A per-day ledger. Each day you keep the wish he gains; each day you break it he loses. Five missed days and he's gone.
- **How did it know which permissions to ask for?** It reads the wish: walking means motion, places mean location.
- **Is the time skip real?** No, it's a demo control, the only way to show a week in three minutes.
