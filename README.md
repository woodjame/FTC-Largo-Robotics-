# BIOBUZZ Auto Simulator – Largo Robotics

A browser simulator for FTC **BIOBUZZ** (2026–27) AUTO. A team loads its autonomous code and watches how it plays out against the game rules, alone or with an alliance partner. It shows paths, launches, hive tips, flower and garden pickups, parking, scoring and rule problems, in a top view and a 3-D view.

**FTC teams using the simulator: start with [TEAM_GUIDE.md](TEAM_GUIDE.md).** This README is for people improving the simulator itself.

Everything runs in the browser from one file, **`index.html`**. There's no server, no build step and no accounts, and team code never leaves the user's computer.

## What's in this folder

```
biobuzz-auto-sim/
├── index.html            the whole simulator (open it in a browser)
├── README.md             this file (for people improving the simulator)
├── TEAM_GUIDE.md         instructions for FTC teams using it
├── team/index.html       the team edition (built by tools/build_team.py)
├── ARCHITECTURE.md       how the code is organised and how to change it
├── tools/
│   ├── load.js           pulls the engine + samples + defaults out of index.html
│   ├── headless.js       run matches from the command line (no browser)
│   ├── check.js          regression check – run before sharing a change
│   ├── build_team.py     builds the team edition
│   └── cmp_team.js       checks the team edition runs exactly like the source
├── tests/fixtures/       example team code the checks use (one file per code style)
└── robot-code/           Java for the robot (not used by the simulator)
    ├── sim_bridge/           SimRecorder.java – records a real run for replay
    ├── garden_side_auto/     Pedro autos written alongside the simulator
    ├── solo_garden_auto/
    ├── turret_garden_auto/
    ├── flower_side_auto/
    ├── Constants.java        shared Pedro constants
    └── IntakeVision.java     intake-camera helper
```

## Quick start

1. **Use it:** double-click `index.html`. It opens in any modern browser (Chrome, Edge, Firefox, Safari). The 3-D view loads three.js from cdnjs, so it needs an internet connection; the top view works offline.
2. **Try team code:** on a robot card, click **Upload** and pick a `.java` file (or a `.csv` robot log), then press Play.
3. **Change the simulator:** edit `index.html` in any text editor and reload the browser.
4. **Check the change:** run `node tools/check.js` (needs [Node.js](https://nodejs.org) 18 or newer, nothing to install). It should end with **All checks passed**.

## Command-line tools

```
node tools/check.js                              all regression checks (exit code 0 = pass)
node tools/headless.js                           one match with the sample robots, full event log
node tools/headless.js --seeds 20                20 random matches, one line each
node tools/headless.js --RA MyAuto.java          your code on the red audience robot (RA, RR, BA, BR)
node tools/headless.js --RA run.csv              a robot log recorded with SimRecorder.java
node tools/headless.js --compile MyAuto.java     what the code reader understands, step by step
node tools/headless.js --set tipPollen=9         change a setting (names: DEFAULT_SETTINGS in index.html)
node tools/headless.js --RA-opt intakeCam=true   change a robot-card option for one robot
```

Both tools read the engine straight out of `index.html`, so they always test exactly what the browser runs.

## Code the simulator can read

| Where teams copy from | Recognised by |
|---|---|
| Pedro Pathing 3 + Ivy (current pedropathing.com docs) | `PoseFactory`, `line()`/`curve()`/`path()`, `sequential(follow(follower, …))` |
| Pedro Pathing 2 (older docs, most existing code) | `new Pose`, `BezierLine`/`BezierCurve`, `switch (pathState)` / any `setState(n)` |
| Crossbotics FTC helper library (goBILDA / REV / AndyMark / Studica starter bots, quickstart, cookbook) | `extends Auto<Robot>` with `steps(Steps s, Robot robot)`: `s.start(...)`, `.move`, `.driveTo`, `.follow(PedroPath…)`, `.turn`, `.action`, `.run`, `.waitSeconds`, `.parkWithSeconds` |
| Road Runner 1.0 | `actionBuilder(...)` |
| FTC SDK sample autos (FtcRobotController `external/samples`) | `encoderDrive`, `driveStraight`/`turnToHeading`/`holdHeading`, timed `setPower` |
| Anything else | **Translate** on the robot card, or a robot log from `SimRecorder.java` |

For helper-library autos, select `Tunables.java` (and any shared route file such as `Routes.java`) together with the auto when uploading; the simulator then uses the exact distances and reads the shared steps.

The reader also works out a team's own small helper functions (like a `P(x, y, deg)` that mirrors poses for blue). It answers `red()` / `isRed()` / `RED` from the robot slot's alliance, follows state machines step by step, and reads through helper methods. See ARCHITECTURE.md for details.

## Team edition (what other teams get)

`index.html` here is the **Largo source**: readable code, comments and the four sample autos. Keep it in a **private** repository.

Other teams get the **team edition**, built from it:

```
python3 tools/build_team.py index.html team/index.html     (needs Bun: https://bun.sh)
```

The team edition has no sample robot code (the robot cards start empty and there is no *Load sample* button), and every script is minified: comments removed, names shortened, no readable source. It runs exactly the same engine; `node tools/cmp_team.js` checks that the team edition and the source give identical results on the test autos in `tests/`. The build stops with an error if any piece of the sample code is left in the output.

Nothing that runs in a browser can be completely hidden, because the browser has to download it. The team edition has no readable source, no comments and no example code to copy, which is as far as a web page can go.

## TeleOp simulator (stage 1)

`teleop.html` lets teams drive with a PS5 controller (or the keyboard). Each robot card sets the driver (gamepad1) and operator (gamepad2) controllers, what every PS5 button does, and the robot's build and timing; it starts from the AUTO card in the same browser. Stage 1 covers driving, collisions with walls, the hive frame, flowers and other robots, and the mechanisms' buttons and timing. Game elements and scoring come next.

Edit `teleop.src.html`, then run `python3 tools/build_teleop.py` – it copies the simulation engine in from `index.html`, so both pages always share the same field and rules. The TeleOp page isn't in the team edition yet.

## Servos

The code reader finds `Servo`, `CRServo`, `ServoImplEx` and `CRServoImplEx` declarations, their hardware-map names, `setPwmRange`, `scaleRange`, `setDirection(REVERSE)` and the position set in `init()`/`start()`/constructors/before `waitForStart()`. Every `setPosition`/`setPower` becomes a timed servo step. The engine models the pulse the SDK sends (600–2400 µs by default) and the servo's response, using maker specs for the Axon MINI, Axon MAX and goBILDA Torque (25-2), Speed (25-3) and Super Speed (25-4) at 5 V or 6 V. In continuous mode, speed follows each servo's continuous pulse window. Each robot card sets the model, the programmed mode and the servo's job (flower bar, intake roller, kicker, gate). Events use the kinds `servo` and `servowarn`.

## Putting it on the web (GitHub Pages)

1. Create a **public** GitHub repository and upload this folder, keeping `index.html` at the top level.
2. In **Settings → Pages**, set Source to **Deploy from a branch**, then **main** and **/ (root)**, and Save.
3. After a minute or two, the site is at `https://YOUR-USERNAME.github.io/REPO-NAME/`.

To update, upload the new `index.html`; it's live a minute or two after the commit. Saved setups (team names, code, settings) live in each visitor's browser, per web address.

## Sharing changes

- Keep changes small and run `node tools/check.js` before sending `index.html` back.
- If a change is supposed to alter the baseline (for example a rule update that changes the sample score), say so and update the numbers in `tools/check.js`.
- New kind of team code? Add an example file to `tests/fixtures/` and a line to section 2 of `tools/check.js`.
- Game rules come from the **BIOBUZZ competition manual only**. Please don't borrow behaviour from earlier seasons' manuals.

## Known limits

- **Code is read, not run.** Decisions made while the robot runs, such as a branch that depends on a sensor, follow the first branch written. The reader says which states can go two ways.
- **Estimates:** timed SDK moves, shot accuracy and drivetrain speed are approximations. Robot logs give the most trustworthy result.
- **AprilTags:** BIOBUZZ tags move with the hive, so they're used only to tell which cell is up, not to locate the robot (this matches SDK 12.0's guidance).
- **Placeholders to confirm:** the blue rear-cell tag IDs (42–45) need checking against manual Figure 9-17.

Contact: Largo Robotics, Largo High School, Largo, FL. Coach James Wood, largoroboticsteam@gmail.com.
