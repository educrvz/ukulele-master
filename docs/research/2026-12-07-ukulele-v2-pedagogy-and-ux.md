# Ukulele Master V2 — Pedagogy, Exercises & Family UX Research

> **Status:** Research only (no code changes). Prepared 2026-12-07 from Edu's Notion records, the current `ukulele-master` v4.5.1 codebase, YouTube ukulele pedagogy, app retention research, and Brazilian early-childhood ukulele methods.

---

## 1. Diagnosis: Where Ukulele Master Stands Today

### What already works well (keep and build on)
- **Calm, phone-first zero-scroll stage (ADR 0004):** Daily G–C–E–A live tuner front door → one-screen lesson → quiet post-check-in reward (`4 days/week` rhythm, no punitive streak traps).
- **Strong teaching conventions:** Bilingual `A (Lá)` / `Am (Lá menor)` labels everywhere, paired finger-placement + player's-view sounded-note diagrams (with `=` same-pitch and `8ª↑` octave markers), Edu's confirmed `2–3–1` fingering for `G (Sol maior)`, and honest `mic` vs `self` evidence.
- **High-leverage audio & mic engine already built:**
  - Bundled CC0 FreePats recorded ukulele samples — **including body tap and chuck** (`js/audio.js`).
  - SVG renderers for chord charts, player's-view necks, **strumming diagrams with `D`, `U`, `.` (ghost), `X` (chuck)**, single-note neck maps, and an animated downstrum guide (`js/diagrams.js`).
  - Working mic verifiers for **single notes (`NotesCheck`)**, **string-by-string checks (`StringsCheck`)**, **strum count + rhythm evenness (`StrumCheck`)**, **chord sequences (`ChordsCheck`)**, and **hands-free 1-minute chord changes (`ChangesCheck`)** (`js/mic.js`, `js/dsp.js`).
- **Three isolated profiles:** Edu (`uke-master-v1`), Theo (`?profile=theo`), and Nino (`?profile=nino`).

### Four gaps blocking real mastery for Edu, Theo, and Nino

| Gap | Evidence from Notion & Repo | Impact |
| --- | --- | --- |
| **1. Song-only tunnel vision (downstrums only)** | `js/song-goal.js` hardcodes `D.D.D.D.` (4/4) or `D.D.D.` (3/4) for every song step. The original 48-dose curriculum (Island Strum, scales, melodies, fingerpicking, blues, barre chords, chuck) was archived in `js/data.js` when v3 switched to pure Song Goal Mode. | Edu finished 18/18 of *Three Little Birds* without the app ever teaching down-up, Island Strum, Reggae off-beat, chucking, scales, or fingerstyle. |
| **2. One-size-fits-all UX across ages 4–5, 6–7, and adult** | Theo (Y1/Y2, ~6–7 yrs) hit the classic 3-finger `G` wall on *One Love* and needed a Dec 6 restart to 1-finger `Am`/`C` (*We Will Rock You*, 60 BPM, 5 min/day). Nino (K4/K5, ~4–5 yrs) sees the same text-heavy adult UI. | Young kids bounce off 3-finger chords, dense text, and technical metrics; adults want deeper skill structure and visible mastery progression. |
| **3. Fretboard & note blindness** | Song steps treat chords as isolated shapes. There are no active drills for finger independence, fretboard note geography, or single-note melodies — even though `NotesCheck` and `noteMap` already exist. | Learners memorize a few shapes without understanding the neck or building the dexterity needed for fingerstyle pieces Edu saved in Notion (*Spanish melody pull-off*, *Für Elise*, *Moonlight Sonata*). |
| **4. Untapped family library already owned** | Edu's Notion lists 5 saved YouTube inspirations (*YourGuitarSage* dexterity, *Brandon D'Eon* anchor finger, 3 fingerstyle/melody shorts) AND a complete archived Hotmart course (**Toque Ukulele para Seu Filho** — 75 modules, 703 lessons in Drive) with 1-finger kids' songs, 22 *Jogos dos Acordes*, *Levadas*, and *Teoria Musical Básica*. | Rich, curated, culturally relevant material sits disconnected from daily practice. |

---

## 2. YouTube, App & Pedagogy Research: What Works vs. What Fails

### A. Popular YouTube Ukulele Teachers — What Each Does Best

| Creator / Method | Core Strength | Signature Mechanics to Borrow for V2 |
| --- | --- | --- |
| **Bernadette Teaches Music** (*30-Day Ukulele Challenge*) | Highest-completion structured beginner path; certified music educator. | **Day 1–2 musical win** (melody immediately), habit framing ("Uke Zone"), **interleaving** scales/reading/tabs with songs, built-in **checkpoint tests** (Day 12), warm non-perfectionist pacing. |
| **Cynthia Lin** (*Ukulele 101*) | Song-first groove, singing + strumming, smooth chord changes. | Clear **strumming ladder** (Backbeat → Island Strum `D DU UDU`), dedicated *"How to Practice Chord Changes"* lag drills, slow-to-tempo play-alongs. |
| **Ukulele Underground** (*Aldrine Guerrero*) | Turning casual chord-strummers into real musicians. | **Spider walks** (1–2–3–4 chromatic dexterity), strict metronome tempo stepping (+5 BPM), percussive **chucking/chugging**, reggae & blues grooves, explaining *why*. |
| **Marco Cirillo & Ukulele Zen** (*Stu Fuchs*) | Accessible fingerstyle, musicality, zero-tension technique. | Right-hand **PIMA** (`P-I-M-I` rolling arpeggios), **hammer-ons & pull-offs** (directly matching Edu's saved *Spanish melody* & *Für Elise* clips), slow meditative precision at 60 BPM. |
| **The Ukulele Teacher & TenThumbs** | Fast recognizable songs & frustration-free workarounds. | **"Cheater chord" substitutions** (e.g., `E7` instead of nightmare `E`; 1-finger `C7`/`Am`/`C` starters) so a hard shape never stalls joy. |
| **Brazilian Pedagogy** (*Leandro Donato — Uke, Ukê, Ukulele!*, *João Tostes*, *Vinícius Vivas*, + *Toque Ukulele para Seu Filho*) | Kids' playfulness + Brazilian rhythmic identity. | **1-finger adaptations** of Brazilian childhood classics (*O Sapo Não Lava o Pé*, *Borboletinha*, *Marcha Soldado*, *Escravos de Jó*), *Jogos dos Acordes*, and Brazilian **levadas** (*xote, baião, samba*). |

### B. Practice Science & App Benchmarks (JustinGuitar, Yousician, Fender Play, Kala)

**What consistently works (retention + real mastery):**
1. **Interleaved micro-blocks (JustinGuitar model):** Short sessions split into `Tune → Accuracy Drill → Speed/Rhythm Drill → Song` outperform blocked repetition of one thing because forcing motor-pattern retrieval cements muscle memory faster.
2. **Separating Accuracy from Speed:** Never ask a beginner for fast *and* spotless at the same time. Pair slow **"Chord Perfect / Squeeze-Release / String-by-String"** checks with fast, messy **"1-Minute Changes"** (target: 30 switches/min = song-ready; 60/min = fluent).
3. **Isolating hands before combining:** Muting strings with the left hand ("Muted Strum / Air-Strum") lets the right hand lock in `D U D U`, ghost strums, and Island Strum without left-hand panic.
4. **Visible micro-milestones across skills:** Learners stick when they see concrete proof of growth (*"C⇄G went from 14 to 28 changes/min"*, *"Mastered Island Strum at 75 BPM"*), not just an endless song list.

**What fails (top 6 reasons ukulele learners quit):**
1. **The "Stop-and-Start" Chord-Change Habit (#1 killer):** Stopping the right hand to hunt for fingers breaks musicality and convinces people they "have no rhythm." *Fix:* train the right hand as an unstoppable pendulum; start moving fingers on the last upbeat.
2. **The 3-Finger G / E / B♭ Wall:** Introducing 3-finger `G` before 1- and 2-finger muscle memory is automatic (what happened to Theo on *One Love*) or throwing `E` / `B♭` without stepping-stone drills causes immediate drop-off.
3. **The "Robot Mic" Frustration Trap (Yousician's main flaw):** Strict automated pitch/timing rejection on soft strums or room noise frustrates beginners and makes 4–7 year olds cry or quit. *Fix:* keep honest `mic` vs `self`, and give **Kids Mode** wider timing/loudness tolerance that celebrates effort.
4. **Passive Video Watching (Fender Play / YouTube binge trap):** Watching lessons feels productive but builds zero muscle memory. *Fix:* every tip must be a 1–3 minute active rep.
5. **Scrolling-Tab Tunnel Vision (Guitar Hero trap):** Reacting to falling notes builds screen-reflexes, not fretboard awareness or independent playing.
6. **The Permanent "Downstrum Campfire" Plateau:** Song-only apps that stay on `D D D D` leave learners unable to play real grooves, melodies, or upper-neck notes.

---

## 3. Mastery Framework: 4 Pillars × Clear Levels (L0 → L5)

To build genuine mastery without overwhelming anyone, organize all non-song skills into **4 clear pillars**. Every level has concrete, verifiable goals (most checkable with the app's existing `mic.js` engine!).

### Pillar 1: Frets & Finger Dexterity ("Hands")
| Level | Skill Goal | Concrete Exercises | Mic / Check |
| --- | --- | --- | --- |
| **L0** | Comfortable hold & 1-finger press | **Turtle Hug posture**; **Sleeping/Wake-Up Finger** (kids); **Squeeze-Release** (press just enough for clean ring, release tension, repeat ×10). | `StringsCheck` (clean ring) |
| **L1** | 1-finger chord agility | **Seesaw** (`Am ↔ C` — finger 2 lifts as finger 3 lands); **1-finger 4-string check** (`Am`, `C`, `C7`, `A7`). | `ChangesCheck` (target 20+/min) |
| **L2** | Anchor-finger independence | **Anchor & Visitor** (*Brandon D'Eon* adaptation): `Am ↔ F` (finger 2 stays), `Am ↔ Dm` (finger 2 stays), `C → G` (ring finger hops fret 3 `A→E`). | `ChordsCheck` + `ChangesCheck` (30+/min) |
| **L3** | All 4 fingers on frets (Spider Walk) | **1-String Spider** (`1-2-3-4` on A string, keeping fingers down); **4-String Spider** across `G→C→E→A`; **Finger-Order Permutations** (`1-3-4-2`, `1-4-2-3` from *YourGuitarSage*). | `NotesCheck` (exact pitch sequence!) |
| **L4** | Finger pairs & clean 3-finger/barre | **Pair Isolation** (`1/3`, `2/4` pinky wake-up); **Mini-Barre** (`B♭` strings E+A fret 1); **Full Barre** (`Bm` fret 2, bony-edge roll). | `StringsCheck` (all 4 clear) |
| **L5** | Legato articulation | **Hammer-on** (`0→2`, `2→3`) & **Pull-off** (`3→2→0` on A string — directly prepares Edu's saved *Spanish melody* & *Für Elise* shorts!). | `NotesCheck` (pitch transitions) |

### Pillar 2: Fretboard & Notes ("Neck")
*Pedagogical rule: teach the neck via **landmarks & octaves**, never brute-force memorization of 44 frets.*

| Level | Skill Goal | Concrete Exercises | Mic / Check |
| --- | --- | --- | --- |
| **L0** | Know the 4 open strings | **Open-String Callout** (`G (Sol)`, `C (Dó)`, `E (Mi)`, `A (Lá)`): app calls a string, learner plucks it. | `NotesCheck` |
| **L1** | First-position natural notes (frets 0–3) | **5-Note Climb** (`C–D–E–F–G` on C & E strings) → **Full C Major Scale** (`C D E F G A B C`). Say bilingual note names aloud. | `NotesCheck` |
| **L2** | Hear octaves & repeated notes | **"Same Name, Different Floor"**: compare open `C` vs high `C` (A fret 3, `8ª↑`), and open `G` vs E fret 3 (`=` same pitch). | `NotesCheck` + ear quiz |
| **L3** | Fretboard Landmarks (5th, 7th, 12th) | **Anchor Frets:** Fret 5 = `C–F–A–D`, Fret 7 = `D–G–B–E`, Fret 12 = open strings `8ª↑`. **Find-One-Note Game:** *"Find all `D (Ré)` notes on the neck"* (`G2, C7, E10, A5`). | `NotesCheck` (timed Note Hunter!) |
| **L4** | Horizontal fluency | **Single-String Major Scale:** play C Major entirely along the A string (`0-2-3-5-7-8-10-12`) to break out of the fret 0–3 box. | `NotesCheck` |
| **L5** | Movable chord geometry | **Slide the Shape:** `F` shape (`2010` → barre `F#`, `G`, `A`) and `B♭ → B → High C` (`5433`), naming the root note as you move. | `ChordsCheck` |

### Pillar 3: Strumming & Rhythm ("Groove")
*Pedagogical rule: **isolate right hand with muted strings first**, keep the **pendulum moving continuously** (air-strumming ghost beats), then add chords.*

| Level | Pattern | Visual Notation | Musical Feel / Use Case |
| --- | --- | --- | --- |
| **L0** | Open / Heartbeat Downstrum | `D . D . D . D .` (60 BPM) | Kids' starter; locking into a steady beat. |
| **L1** | Steady 4 & Waltz 3/4 | `D . D . D . D .` / `D . D . D .` | Accented beat 1; *Happy Birthday*, *Marcha Soldado*. |
| **L2** | Straight Eighths (Down-Up) | `D U D U D U D U` | Loose wrist flick; index nail down, pad up. |
| **L3** | Ghost / Folk Strum | `D . D U . . D U` or `D . D U D . D U` | First intentional "air-strum" miss while pendulum keeps swinging. |
| **L4** | **The Island Strum** | `D . D U . U D U` | Iconic ukulele groove (*Somewhere Over the Rainbow*, *I'm Yours*, *Riptide*). |
| **L5** | **Percussive Chuck** | `D . X U . U X U` | Snare-drum backbeat using fleshy palm edge (`X` sample already in FreePats!). |
| **L6** | **Reggae Off-Beat** | `. U . U . U . U` (or muted `D` + left-hand squeeze-release) | Authentic *Three Little Birds* & *One Love* groove! |
| **L7** | **Brazilian Levadas** | **Xote**, **Baião**, **Samba** (adapted from Edu's Hotmart *Aula Bônus — LEVADAS*) | *Asa Branca*, *Xote das Meninas*, *Aquarela*, family Brazilian repertoire. |

### Pillar 4: Chords, Songs & Fingerstyle ("Music")
- **Chord Ladder (explicit gating so kids never hit a wall):**
  - **Tier 1 (1 finger):** `C6 (open)`, `Am`, `C`, `C7`, `A7`, `F(easy/Fadd9)`
  - **Tier 2 (2 fingers):** `F`, `A`, `D7 (Hawaiian)`
  - **Tier 3 (3 fingers):** `G (2–3–1)`, `G7`, `Dm`, `Em`, `D`, `E7`
  - **Tier 4 (Barre / Extended):** `B♭`, `Bm`, `B`, `Fm`, `High C`
- **Fingerstyle & Melody Ladder (connecting Edu's saved Notion videos!):**
  - **F1:** Thumb single-note melodies (*Twinkle*, *Ode to Joy*, *Asa Branca* riff)
  - **F2:** Rolling arpeggio (**P–I–M–I**: Thumb G/C, Index E, Middle A) over `C–Am–F–G`
  - **F3:** Melody + pull-off/hammer-on riffs → **Edu's Notion Video #1** (*Spanish melody on A string*) & **Video #3** (*Für Elise easy ukulele*)
  - **F4:** Beginner chord-melody (*Greensleeves*, *Stand By Me*) → **Edu's Notion Video #2** (*Moonlight Sonata* adapted for High-G standard tuning, explicitly noting the original is Low-G/baritone).

---

## 4. Tailoring for All Three Learners: Nino vs. Theo vs. Edu

The single biggest insight from Notion + child-development research is that **a 4–5 year old, a 6–7 year old, and an adult cannot share the same pacing or UI density**, even inside the same app.

| Dimension | **Nino** (K4/K5, ~4–5 yrs) | **Theo** (Y1/Y2, ~6–7 yrs) | **Edu** (Adult beginner+) |
| --- | --- | --- | --- |
| **App Mode** | **Kid Explorer (Visual)** | **Kid Builder (Guided)** | **Mastery Track** |
| **Session Length** | **3–5 min** (2–3 mini-activities, ~90 s each) | **5–8 min** (1 tiny game + 1 song step) | **5–15 min** (interleaved routine) |
| **Chord Ceiling** | Open strings + **1-finger only** (`Am`, `C`, `C7`, `A7`) | **1-finger solid** → gentle intro to **2-finger (`F`)**; no 3-finger `G` until unlocked | Full progression (`Tier 1 → Tier 4` + movable shapes) |
| **Strumming** | Steady downstrum / animal-beat clapping (`D . D .`) | Steady downstrum → slow `D U` | Full L0–L7 ladder (Island, Chuck, Reggae, Brazilian levadas) |
| **Visual Language** | Big color-coded dots (matching **physical stickers** on his uke!), icons, somatic names (*"floor 2"*, *"wake-up finger"*), minimal text | Color-coded dots + simple short prompts + visual stars/stickers | Paired finger + sounded-note bilingual charts, BPM/CV stats, full 4-pillar mastery map |
| **Mic Behavior** | **Generous / Cheerful:** rewards any clear strum or note without red-X frustration; parent tap-to-cheer always handy | **Encouraging:** wider timing window; gentle retry prompt | **Honest & Precise:** exact `mic` vs `self`, `per: 2` strum check, 1-min change counter |
| **Signature Exercises** | *Wake-Up Caterpillar Finger*, *Red Light / Green Light Strum*, *Echo Open Strings*, 1-finger *We Will Rock You* / *O Sapo Não Lava o Pé* | *Freeze-Chord Reflex*, *1-Finger Song Jam*, *Note Treasure Hunt (frets 0–3)*, *Seesaw `Am↔C`* → *Anchor `Am↔F`* | *Interleaved 5–10m Dose*, *Spider Walk*, *Note Hunter*, *Strum Gym*, *1-Min Changes*, *Three Little Birds (Reggae Upgrade)*, *Spanish Melody / Für Elise* |

> [!TIP]
> **Physical + Digital Bridge for the Boys (Low-cost win):** Putting tiny colored dot stickers on Theo's and Nino's ukulele fretboards that **match the exact colors in `js/diagrams.js`** (`1 = teal`, `2 = coral`, `3 = amber`, or fret-color coding) cuts translation cost to near zero for a 4–7 year old!

---

## 5. Proposed V2 Interface & Experience Architecture

### Design Guardrail: Keep ADR 0004's Zero-Scroll Calm (Signal-to-Noise Audit)
Adding 4 skill pillars, kids' games, and video packs risks turning the clean v4 stage back into a noisy dashboard (violating **Hick's Law** and **Gate B**). The architecture below keeps the **exact single-screen front door** while unlocking real depth behind two clean seams:

```mermaid
flowchart TD
    A["Open App · Profile Selector (Edu | Theo | Nino)"] --> B{"Daily Tuner Done Today?"}
    B -- No --> C["Live G·C·E·A Tuner (30s) · Kid Mode: Animal/Color Strings"]
    B -- Yes --> D{"Profile Mode"}
    C --> D

    D -- "Mastery Mode (Edu)" --> E["Single-Screen Daily Dose\nInterleaved: 1 Micro-Drill (2m) → 1 Song Step (3m)"]
    D -- "Kid Mode (Theo / Nino)" --> F["Single-Screen Play Mission\nBig Visual Card: 1 Mini-Game (2m) → 1-Finger Song Jam (2m)"]

    E --> G["Quiet Reward Screen\nPillar Level Progress + Weekly Rhythm (4/wk) + Optional 30s Bonus"]
    F --> H["Kid Celebration Screen\nSticker / Star Stamp + 'Play Together with Dad?'"]

    E -. "Top Drawer (☰)" .-> I["4-Pillar Skill Map · Song Goal & Tier · Exercise Lab · Video Queue · Diary"]
    F -. "Parent Lock / Menu" .-> J["Pick Kid Song (1-Finger Catalog) · Family Jam Mode · Settings"]
```

### Five Core V2 Interface Concepts

1. **Dual-Track Interleaved Daily Dose (replaces Song-Only linear step):**
   - Instead of making Edu choose between "Songs" and "Drills" every day (Hick's Law friction), Today's 5-minute session automatically pairs **one 2-minute Skill Micro-Drill** (chosen from your next Mastery Pillar milestone OR the exact bottleneck of your current song — e.g., Reggae off-beat or `C⇄G` anchor hop) followed by **one 3-minute Song Step**.
   - You can always skip straight to the song or open the **Exercise Lab** in the drawer to drill any pillar directly.

2. **The 4-Pillar Mastery Map (in the Drawer, with a tiny progress pill in Reward):**
   - Visual glanceable bars for **Hands (Frets)** · **Neck (Notes)** · **Groove (Strums)** · **Music (Chords/Fingerstyle)**, each showing `L0 → L5` and the **one concrete next milestone** (e.g., *"Groove L4: Play 4 bars of Island Strum at 75 BPM"*).
   - Survives across songs! Finishing *Three Little Birds* no longer feels like resetting to `0/N` — your Mastery Levels stay earned forever.

3. **Upgradeable Song Tiers (fixing the "Downstrum-Only" Song Goal Mode):**
   - Every song unlocks **3 playable levels** on the same chart:
     - **Level 1 — 1-Finger / Starter** (for Nino & Theo, or Day 1 on a new song; simple downstrums, simplified 1–2 finger chords where possible).
     - **Level 2 — Full Chords + Steady Pulse** (current v4 level).
     - **Level 3 — Real Groove** (applies the song's real strumming pattern: e.g., **Reggae off-beat** for *Three Little Birds* & *One Love*, **Island Strum** for pop/folk, **Xote/Baião** for Brazilian songs, **Chuck** for upbeat tracks).
   - Reuses `DG.strum()` + FreePats audio + live slot highlighting that already exist!

4. **Interactive Exercise Lab (3 high-impact interactive trainers using existing mic DSP):**
   - **Strum Gym:** Shows animated `D U . X` pendulum slots with audio playback, a **"Mute Left Hand First"** toggle (plays muted percussive guide before adding chords), tempo slider (`50 → 110 BPM`), and mic rhythm-steadiness check.
   - **Fret & Spider Lab:** Horizontal player's-view neck showing `1–2–3–4` stepping dots (or pull-off/hammer-on arcs) with live `NotesCheck` pitch detection so each clean fret lights up green as you play it!
   - **Note Hunter (Fretboard Game):** Calls out a bilingual note — e.g., *"Find `D (Ré)` on fret 0–5"* (Easy) or *"Find ALL 4 `D (Ré)` notes on the neck"* (Master) — listens via `NotesCheck`, lights up each found fret on the neck, and teaches the 5th/7th/12th-fret landmarks visually.

5. **Family Jam Mode (Co-Play for Edu + Theo + Nino):**
   - Because all three share songs (*We Will Rock You*, *Three Little Birds*, *O Sapo Não Lava o Pé*, *Borboletinha*, *Marcha Soldado*), a **"Jam Together"** view puts a shared beat/playhead on screen with **two stacked chord strips**:
     - Top strip (Dad): Full chords + real strum pattern (`G`, `C`, `F` + Reggae/Island).
     - Bottom strip (Boys): Color-coded 1-finger or open-string hits on the big beats (`C` / `Am` / open strum).
   - Turns solo screen practice into a 5-minute living-room band session!

### Signal-to-Noise Audit of This V2 Proposal
- **Verdict:** `pass` (with one explicit Watch item).
- **Finding:** Keeping the front door as a single zero-scroll stage (`Tune → Today's Step → Reward`) and hiding the 4-Pillar Map + Exercise Lab inside the drawer preserves Gate B hierarchy and avoids Hick's Law bloat, while Kid Mode removes reading/metric noise for ages 4–7.
- **Watch:** Interleaving a Skill Drill + Song Step in one daily session adds a second sub-stage; keep each sub-stage skippable in one tap (`Skip to song →`) so a 5-minute tired evening never feels blocked.

---

## 6. Leverage Check: What's Already Built in `ukulele-master`

One major advantage of this codebase is how much of V2 is **already engineered** under the hood — no frameworks, bundlers, or storage resets required:

| V2 Capability | Existing Code We Can Reuse | New Work Needed |
| --- | --- | --- |
| **Strum Gym (`D U . X` + Reggae/Island/Chuck)** | `DG.strum()` SVG with `data-slot`, FreePats chuck & tap audio in `js/audio.js`, `StrumCheck` in `js/mic.js` | Wire patterns into `playSpec()`, add muted-strum guide mode, tempo stepper, and Brazilian levada patterns |
| **Fret/Spider Lab & Note Hunter** | `DG.noteMap()` & `DG.neck()` in `js/diagrams.js`, `NotesCheck` + `DSP.detectPitch()` in `js/mic.js`/`js/dsp.js` | Extend `DG.neck()` past 5 frets (to 12 frets for Note Hunter / horizontal scales) + interactive game loop |
| **4-Pillar Mastery Map & Archived Lessons** | 48 structured doses already written in `js/data.js` (bilingual!) | Refactor/promote the best doses into the 4-Pillar skill tree + add Spider Walk, Note Hunter, Pull-off/Hammer-on, and Brazilian levadas |
| **Kid Mode (Nino & Theo)** | Isolated per-profile storage in `js/profile.js` (`uke-master-v1-theo`, `uke-master-v1-nino`) | Add `profile.mode = 'kid' | 'mastery'` visual theme/layout, 1-finger chord filter, kid mini-game cards, forgiving mic thresholds |
| **1-Finger Kids & Video Song Packs** | `js/song-catalog.js` bundled song engine + Hotmart Drive index (`resources.json` / `search.sqlite`) + Notion *Videos I want to play* | Curate clean chord-only (no copyrighted lyrics) starter packs: 1-Finger Brazilian Kids Pack + Edu's Fingerstyle Mini-Riffs |
| **Family Jam Co-Play** | `sectionBarGroups()` + live `onSlot` playhead in `js/song-goal.js` | Dual-row synchronized strip (Dad part + Kid 1-finger part) |

---

## 7. Deep-Dive Decisions Locked In (2026-12-07 Round 2)

Edu confirmed all five strategic choices:
1. **Unified A + B + C Scope:** Build **Mastery Lab + Kid Mode + Family Jam** as one cohesive V2 architecture (phased into clean shippable slices, not forced to choose only one).
2. **Physical Fret Stickers for Theo & Nino:** Open to adding colored stickers on their ukuleles to match the app's visual system.
3. **Generalized 1-Finger Framework (expanding Hotmart *Toque Ukulele para Seu Filho*):** Extract the 1-finger / 2-position harmonic engine so *any* simple kids' song (not only a hardcoded list) can be played with 1 finger.
4. **Acoustic Instrumental / Fingerstyle Track (Edu):** Dedicated melodic/fingerstyle progression tailored to Edu's saved inspirations (*Spanish melody pull-off*, *Für Elise*, *Moonlight Sonata*).
5. **Distinct Kid Modes for Theo vs. Nino:** Simpler icon-first experience for Nino (~4–5, 1-finger only) and guided 1→2-finger builder for Theo (~6–7).

---

### A. The Generalized 1-Finger Song Engine (Expanding Fê Stok's *Toque Ukulele para Seu Filho* Method)

Analysis of the Hotmart course inventory (`5.0 - Cifras - Adaptadas 1 dedo`: `F9`, `C7`, `1 dedo 2 posições`) confirms the exact music-theory trick that lets young children play **dozens of real songs with one finger**:

| Song Harmony Pattern | Auto-Transposed Key | 1-Finger Chord Shapes | Physical Finger Motion | Songs Unlocked Automatically |
| --- | --- | --- | --- | --- |
| **Major I – V / I – V7** *(80%+ of children's & folk songs)* | **F Major** | **I = `Fadd9` (`F9`)** `[0, 0, 1, 0]`<br>**V7 = `C7`** `[0, 0, 0, 1]` | Hop **one finger** between two adjacent strings on **Fret 1** (`E1 ↔ A1`)! | *O Sapo Não Lava o Pé*, *Borboletinha*, *Marcha Soldado*, *Cai Cai Balão*, *Samba Lelê*, *Escravos de Jó*, *Sapo Cururu*, *Ciranda Cirandinha*, *Pintinho Amarelinho*, *Wheels on the Bus*, *Row Row Row Your Boat*, *Baby Shark*, *London Bridge* |
| **Minor / Rock i – III** | **A Minor** | **i = `Am`** `[2, 0, 0, 0]`<br>**III = `C`** `[0, 0, 0, 3]` | Seesaw between **Fret 2 G-string** and **Fret 3 A-string** | *We Will Rock You*, *Rei Davi*, *Elefante*, simple rock riffs |
| **Major I – IV – V / Pop 4-Chord** | **C Major** *(Theo bridge)* or **F Major** *(Nino co-play)* | **Nino (1-finger):** `C6` `[0,0,0,0]` + `Fadd9` `[0,0,1,0]` + `Am` `[2,0,0,0]` (or `Fadd9`/`C7` simplified)<br>**Theo (1→2 finger):** `C` `[0,0,0,3]` + **`F`** `[2,0,1,0]` + `Am` `[2,0,0,0]` → later `G7` | Nino stays on 1-dot hits (harmonically consonant in Family Jam!); Theo graduates to 2-finger `F` ("Blue + Green") | *Three Little Birds*, *Twinkle Twinkle*, *Happy Birthday*, *One Love* (simplified), *Aquarela* (simplified) |

**How V2 generalizes this automatically:**
When *any* song is loaded in Kid Mode (whether bundled or fetched via `/api/song`), the chord engine inspects its harmonic skeleton (`I–V`, `i–III`, `I–IV–V`) and automatically generates a **1-Finger Kid Arrangement** (strictly `Fadd9/C7` or `Am/C` for Nino; `C/Am/Fadd9` → `F` for Theo), labeling it transparently as *"1-Finger Kid Version"* alongside the full version.

---

### B. The 4-Sticker Physical Fretboard System (Theo & Nino)

Instead of cluttering the neck with dozens of stickers, **just 4 small colored dot stickers** on frets 1–3 (matching the exact colors shown in Kid Mode) unlock every 1-finger chord **and** Theo's first 2-finger chord:

| Sticker Color | Position (String · Fret) | Chord Unlocked | Role in Kid Progression |
| --- | --- | --- | --- |
| **Green** | **E (Mi) string · Fret 1** | **`Fadd9` (`F9`)** `[0,0,1,0]` | Home (`I`) in F-major 1-finger songs + "visitor" dot of `F` |
| **Yellow** | **A (Lá) string · Fret 1** | **`C7`** `[0,0,0,1]` | Tension (`V7`) in F-major 1-finger songs (**Green ↔ Yellow** = dozens of songs!) |
| **Blue** | **G (Sol) string · Fret 2** | **`Am`** `[2,0,0,0]` | Minor rock chord (**Blue ↔ Red** = *We Will Rock You*) + "anchor" dot of `F` |
| **Red** | **A (Lá) string · Fret 3** | **`C`** `[0,0,0,3]` | Matches Kala's standard Red = C; bright tonic chord |

- **Why this works for Nino (4–5):** Zero reading required — the screen displays a giant pulsing **GREEN** or **YELLOW** dot matching the sticker under his finger.
- **Why this bridges Theo (6–7) to 2-finger chords:** His first 2-finger chord (`F (Fá maior)` `[2,0,1,0]`) requires zero new spatial memorization — it is literally **"Press BLUE + GREEN together!"**
- *(Optional 5th sticker later for Theo: **Orange** on C-string Fret 1 = `A7` `[0,1,0,0]`.)*

---

### C. Edu's Acoustic Instrumental & Fingerstyle Track (Levels I1 → I6)

Designed specifically for **standard High-G tuning** (with explicit High-G vs. Low-G notes where relevant) to turn Edu's taste for classical/Spanish instrumental ukulele into daily 5–10 minute verifiable exercises:

| Level | Focus | Concrete Exercises | Musical Payoff / Target Piece | Mic / UI Primitive |
| --- | --- | --- | --- | --- |
| **I1** | **Right-hand PIMA & Rolling Bell Arpeggios** | Assign `p=G, i=C, m=E, a=A`. Drill 1: Forward/backward roll (`p-i-m-a-m-i`) at 60 BPM over `Am → F → C → G`. Drill 2: Thumb+finger pinch (`p+a`, `i`, `m`, `i`). | Instant lush acoustic accompaniment on chords you already know. | `NotesCheck` + PIMA finger badges on neck |
| **I2** | **High-G Campanella ("Little Bells")** | Play consecutive melody notes across *different* strings so they ring like a harp: `C0 → C2 → E0 → E1 → G0 → A0 → A2 → A3` (letting every open string ring over the next). | Unlock the unique shimmering voice of a High-G ukulele (*London Bridge*, *Ode to Joy* campanella). | `NotesCheck` + horizontal fret timeline |
| **I3** | **Pull-Offs, Hammer-Ons & Spanish Cadence** | Isolate A-string pull-offs (`3→2→0`, `5→3→2→0`) so pulled notes match plucked volume; pair with Andalusian progression (`Am → G → F → E7`) + `p-i-m-a` roll. | **Notion Video #1:** *Spanish melody on ukulele* (pull-off motif on A string). | `NotesCheck` + curved slur/pull-off SVG arc |
| **I4** | **Classical Melody Picking (`i–m` Alternation)** | Walk right-hand index & middle fingers (`i-m-i-m`) cleanly across E & A strings; practice chromatic oscillation (`E–D♯–E–D♯–E–B–D–C–A`) slowly with zero tension. | **Notion Video #3:** *Für Elise — easy ukulele* opening motif & descending phrase. | `NotesCheck` + tempo stepper (`50→85 BPM`) |
| **I5** | **Intro Chord-Melody (Holding Shape + Moving Melody)** | Hold `C` `[0003]` and hammer/pull `3→5→3` on A string; hold `Am` `[2000]` while plucking melody on E/A strings; thumb carries harmony, `m/a` carries melody. | *Greensleeves*, *Stand By Me* chord-melody, *Asa Branca* instrumental arrangement. | `NotesCheck` / `ChordsCheck` hybrid |
| **I6** | **Classical Triplet Étude (High-G Adaptation)** | Rolling `p-i-m` triplets with slow shifting harmony (`Am → Am/G → F → E7`), focusing on evenness and dampening muddy overlaps between chord changes. | **Notion Video #2:** *Moonlight Sonata* beginner excerpt adapted for High-G (explicitly flagging that the YouTube clip uses Low-G/baritone). | `NotesCheck` + triplet beat visualizer |

---

### D. Unified V2 Phased Roadmap (A + B + C Together — Ready for Planning)

When Edu decides to move from research into planning and implementation, all three pillars fit cleanly into 4 incremental, testable releases without ever breaking `uke-master-v1` storage or ADR 0004's zero-scroll calm:

1. **Phase 1 — Foundation & Profile Modes:**
   - Profile modes (`mastery` for Edu, `kid-builder` for Theo, `kid-explorer` for Nino) + 4-Sticker Color Mode.
   - Generalized 1-Finger Auto-Arranger (`Fadd9/C7` + `Am/C`) wired into both bundled and web-searched songs.
   - Extend `DG.neck()` to 12 frets + add slur/pull-off & PIMA visual markers.
2. **Phase 2 — Edu's Mastery Lab & Acoustic Instrumental Track:**
   - 4-Pillar Mastery Map (`Hands`, `Neck`, `Groove`, `Music/Instrumental`, L0–L5) persisting across songs.
   - Interleaved Daily Dose (`Tune → 2m Skill Drill → 3m Song Step`, with 1-tap `Skip to song →`).
   - Interactive **Strum Gym** (Muted-first toggle, Island, Chuck, Reggae, Brazilian Xote/Baião/Samba), **Spider & Pull-Off Lab**, **Note Hunter**, and **Acoustic Instrumental Track (I1–I6)**.
3. **Phase 3 — Kid Mode & 1-Finger Family Library (Theo & Nino):**
   - Nino's icon-only big-dot play screen + 90-second games (*Wake-Up Finger*, *Red/Green Light Strum*, *Echo Open Strings*) + cheerful/forgiving mic tolerance.
   - Theo's 1→2-finger builder (*Blue + Green = F* bridge, *Freeze-Chord Reflex*, *Note Treasure Hunt 0–3*).
   - Curated chord-only **1-Finger Brazilian & English Kids Song Pack** (inspired by Fê Stok's *Toque Ukulele para Seu Filho* framework; no copyrighted lyrics in the public repo).
4. **Phase 4 — Family Jam Co-Play & 3-Tier Song Upgrades:**
   - Synchronized dual-row **Family Jam View** (Dad's full chords/groove/arpeggio on top + Boys' color-coded 1-finger hits on bottom).
   - 3-Tier progression on every song (`Starter 1-Finger → Full Chords → Real Groove`).

