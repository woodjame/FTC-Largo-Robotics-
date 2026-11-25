# CAD upload – private test site only

This section is turned on only on the private test site (`tools/make_private.py` sets `window.BB_CAD=true`). The public site has no CAD upload.

### Your robot's CAD model
- **Your robot’s CAD model** (on each robot card, AUTO and TeleOp pages): export your robot from Onshape or Fusion as **STL, OBJ, glTF/GLB or 3MF** and pick the file.
  - The file stays in your browser. It’s never uploaded or sent, and online opponents see the stock robot. **Remove model** deletes it. A model picked on one page is used on all of them.
  - Check the **Top view** and **Side view**. If the robot is on its side or the intake points the wrong way, change **Up axis** or **Intake side**. If the size is far off, set **Units**.
  - The card shows the robot’s size and whether it fits the 18 in. starting cube (R102). If it’s bigger, the card says whether it’s within the expanded limit of 18 × 24 × 29 in. tall (R105).
  - The 3-D view draws your model, and the 2-D field shows its outline.
  - **Full shape in physics:** balls hit your robot’s real shape instead of a 17.5 in. box, and its outline is what bumps the walls, the hive frame, flowers and other robots.
  - Very detailed models are simplified to about 80,000 triangles. Leave out screws and other hardware for a faster export.

---

## CAD upload in the code box + full mechanism detection (Nov 25, 2026)
- **Where:** on every robot card, right under **Open code / Upload / Export code / Translate your code** – the **Your robot’s CAD model** panel, open by default, with an **Upload CAD file** button (STL, OBJ, GLB/glTF, 3MF).
- **2-D and 3-D:** switch between **2-D (top + side)** and **3-D** under the upload button. In 3-D, drag to turn the robot, scroll to zoom, or use **Angle / Top / Side / Front**. Every mechanism the simulator found is outlined in its own color (legend underneath); turn **Outlines** off to see the bare model. The grey box is the 18 in. starting cube; the gold arrow points to the robot's front (intake side).
- **What it looks for** (name your parts to make each one “sure”):
  - Shooter: turret or fixed (front / back), flywheel size and position *(built in before)*
  - Intake: rollers or compliant wheels, which side *(built in before)*
  - Transfer: belt, rollers / compliant wheels, ramp, kicker / gate, spindexer *(built in before)*
  - **Drivetrain:** mecanum / omni (from the angle of the small rollers), number of wheels, outer wheel size
  - **Hood + ball spin:** hood over the wheel (backspin), plate under it (topspin) or two stacked wheels; **launch angle** from where the hood ends
  - **Servos and their jobs:** found by name (servo, Axon, goBILDA 2000-series…) or by size (~40 × 20 × 37 mm). Each gets a job from the mechanism it sits next to: turns the turret, moves the hood, kicker / gate, raises / lowers the intake, spins intake or transfer wheels (continuous), moves the flower bar, spindexer, claw, slides / hang
  - **Motors and their jobs:** drive, flywheel, intake, transfer, turret, slides; warns if more than 8 (R501)
  - **Camera:** Limelight (by name or by size) or Logitech C270 / C920, with its height and position
  - **Odometry pods** (small floor wheels inside the frame) and goBILDA Pinpoint; **flower bar, slides / hang, claw, sensors, electronics** by name
- **What it sets on the robot card** (**Use these on this robot**; done automatically on upload): shooter type and position, flywheel size, intake side, drive wheel size, ball spin, launch angle, adjustable hood, AprilTag camera and camera height. Anything wrong can be changed on the card.
- goBILDA structure named “U-Channel” / “Cross channel” no longer counts as a transfer channel.
- The code is in `cad-plus.js` (loaded only on this private site).

---

## Record an AUTO (private test site only)

Drive one robot for 30 seconds with a controller on the **TeleOp page**; the simulator writes the **Pedro Pathing 3 + Ivy** OpMode that repeats it.

1. Turn on the robot you drive (not an AI robot) and set its robot card to match the real robot.
2. In practice, drive it to where it should start the AUTO (a legal G304 spot).
3. Click **● Record an AUTO** (next to Sound; with two or more of your robots on, pick which one beside it). The robot gets its 4 preloaded POLLEN.
4. Recording starts at your first move or button press. Drive the AUTO: intake, spin up, launch, flower bar, turret – 30 seconds.
5. At 0:00 a window shows the code. **Copy code**, **Download RecordedAuto.java**, or **Open it in the AUTO simulator** to play it back (it loads into that robot's card in the same tab; nothing is saved). **Stop** cancels a recording.

What the code contains:
- `start` and one `Pose` per waypoint (Pedro corner inches, degrees) – where you stopped, turned or did something; the wobble of hand driving is smoothed out (Douglas–Peucker, about 1.5 in.).
- One `Path` per drive (`line(...)` with `linear` or `constant` heading), `turnTo(pose)` for turns on the spot, `waitMs(...)` for the time you stood still, and `instant(() -> robot.intakeOn())`, `spinUp()`, `launch(n)`, `barDown()`, `turretTo(deg)` … where you did them.
- The robot card's settings as constants (flywheel RPM, launch angle, shooter, intake position, turret range).
- A `Robot` class whose methods are **blank placeholders** (`hardwareMap.get(DcMotorEx.class, "")` – the hardware names are left empty on purpose).

Limits: it copies where the robot went and what it did, not the driver's speed; the poses are for the alliance that was driven (not mirrored); sensor decisions (e.g. waiting for the Limelight) aren't recorded.

Turned on by `window.BB_REC` (added by `tools/make_private.py`); the code is in `teleop.src.html` (search “Record an AUTO”).

---

## About this private build (Nov 25, 2026)
- Same simulator as the live site (AUTO, TeleOp, Full match, Records), with CAD upload, ball spin and Record an AUTO turned on.
- **No tracking:** no Google Analytics, no GoatCounter, no check-in pop-up, no practice-minute or score posts to your Google Forms. Test runs here never reach the tracker or the public leaderboards.
- Marked "[PRIVATE TEST]" in the tab title and set to noindex so search engines skip it.
- `test-robot-models/` holds sample STL / OBJ / GLB robots for trying the CAD upload.
