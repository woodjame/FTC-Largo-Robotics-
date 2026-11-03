# BIOBUZZ AUTO template – fixed front shooter + Limelight (Pedro Pathing 3.0)

Largo Robotics. A ready-to-run 30-second AUTO for a robot that:

- launches POLLEN out the **front, over the intake**, with a **fixed** shooter angle (6000 RPM flywheel),
- picks up with a full-width intake (312 RPM motor) and pushes POLLEN into the flywheel with two chained rubber wheels (312 RPM "transfer" motor),
- has a **goBILDA Torque servo** on a 3-D printed bar across the intake for pulling POLLEN out of a FLOWER,
- drives with **Pedro Pathing 3.0** on a **goBILDA Pinpoint** with two goBILDA odometry pods,
- has a **Limelight 3A** that reads the AprilTags under the hive cells.

**Your programmers only edit `AutoSettings.java`.** Everything else reads from it.

## What it does (30 s, red shown – blue is mirrored automatically)

| # | Step | About when* |
|---|------|------------|
| 1 | Drive 19 in. forward to the **garden-side shooting spot**, launch the **4 preloads** (that cell starts UP) | 0–3 s |
| 2 | Drive to the **garden**, sweep it with the intake on (**4 POLLEN**) | 3–7 s |
| 3 | Up the side of the hive to the **flower-side shooting spot** (the one nearest the flower), launch the **4 POLLEN** | 7–13 s |
| 4 | Beside the flower: **bar down** → creep in with the intake on (**4 POLLEN**) → **bar up** | 13–18 s |
| 5 | Back to the flower-side spot. **Limelight:** flower-side cell **UP** → launch here. **DOWN** → drive to the garden-side spot and launch there | 18–24 s |
| 6 | **Park** in the lower spot of our loading zone | by 26–29 s |

\*From test runs. Your robot's speed decides the real times – check telemetry (step 9).

Safety built in:
- **Every volley launches all 4.** Once the transfer starts it runs for `FEED_S` and is never cut short. The robot never drives during a volley.
- **No late volleys.** A volley only starts before `LAST_VOLLEY_START_S`. The trip to the garden-side spot only starts before `GARDEN_DETOUR_LATEST_S`. Otherwise the robot keeps its POLLEN for TeleOp and parks.
- **Safety park.** At `PARK_AT_S` it drops everything and parks, after a volley that's already started.
- **The bar is down only at the flower.** The robot waits `BAR_MOVE_S` after every bar move before it drives or launches.
- **Never more than 4 POLLEN.** With the optional ball sensor the intake stops itself at 4.

## Files

| File | Edit it? | What it is |
|------|---------|-----------|
| `AutoSettings.java` | **YES** | Every number and name: hardware names, motor directions, flywheel speed, bar positions, shooting distance, Limelight tags, route, timing |
| `FixedShooterAuto.java` | no | The routine (Pedro 3 paths + Ivy commands), the mechanisms, the Limelight hive reading, telemetry |
| `RedFixedShooterAuto.java` | no | The **RED** OpMode on the Driver Station |
| `BlueFixedShooterAuto.java` | no | The **BLUE** OpMode |

---

## Step 1 – Before you start

1. **Pedro Pathing 3 installed and tuned.** Follow pedropathing.com → *Installation* and *Tuning*, or use **AutoTune**. Your `Constants.java` must use the **Pinpoint localizer** with your two goBILDA pods: their offsets from the robot's center, their directions and the goBILDA pod encoder type. Tune before you run this AUTO. A badly tuned follower drives the right route in the wrong places.
2. **Ivy (Pedro's command library).** Add this line to `build.dependencies.gradle`, then press **Sync Now**:
   ```
   implementation 'com.pedropathing.ivy:pedro:1.1.1'
   ```
3. **Limelight 3A.** In the Limelight web page, set **pipeline 0** to **AprilTag**, family **36h11**.

## Step 2 – Put the files in TeamCode

Copy the four `.java` files into `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/`.

- **Different folder?** Change the `package` line at the top of all four files to match.
- **`Constants` somewhere else?** `FixedShooterAuto.java` imports `org.firstinspires.ftc.teamcode.pedro.Constants` (the Pedro 3 quickstart's location). If yours lives elsewhere, change that one import line.
- **Pedro 2 style `Constants`?** If yours has `createFollower(...)` instead of `create(...)`, change `Constants.create(hardwareMap)` in `init()` to match.

Build. On the Driver Station you'll see **RED Fixed Shooter AUTO** and **BLUE Fixed Shooter AUTO** in the BIOBUZZ group.

## Step 3 – Hardware names (`AutoSettings` section 1)

Make the names in the robot configuration match these, or change the strings in section 1:

| Setting | Default | Device |
|---|---|---|
| `INTAKE_MOTOR` | `"intake"` | 312 RPM intake motor |
| `TRANSFER_MOTOR` | `"transfer"` | 312 RPM motor on the two chained rubber wheels |
| `FLYWHEEL_MOTOR` | `"flywheel"` | 6000 RPM flywheel motor – **plug its encoder cable in** (speed control needs it) |
| `BAR_SERVO` | `"flowerBar"` | goBILDA Torque servo |
| `LIMELIGHT` | `"limelight"` | Limelight 3A (add it as an Ethernet device / Limelight in the configuration) |
| `BALL_SENSOR` | `""` | optional distance sensor where POLLEN come in – leave `""` if you don't have one |

The drive motors and the Pinpoint are named in Pedro's `Constants.java`, not here.

## Step 4 – Motor directions (section 2)

Put the robot **on a block, wheels off the ground**. Run the AUTO for a few seconds and watch:

- **Intake** should pull **in**. If it spits out → `INTAKE_REVERSED = true`.
- **Transfer wheels** should push POLLEN **up into the flywheel**. If not → `TRANSFER_REVERSED = true`.
- **Flywheel** should throw POLLEN **forward**. If not → `FLYWHEEL_REVERSED = true`.

## Step 5 – Flywheel speed and shooting distance (sections 4 and 6)

The angle is fixed, so **where the robot stops decides whether it scores**. Do this once:

1. Set `FLYWHEEL_RPM` to a speed the shooter launches well at (start at 3600).
2. Put the robot facing a hive cell. Load 4 POLLEN and launch at that speed. Use a TeleOp, or this AUTO with the robot moved by hand.
3. Move closer or farther until **all 4 go in**, several times in a row.
4. Measure from the **center of the robot** straight to the spot on the tiles **under the center of the cell**. Put it in `SHOOT_DISTANCE_IN`.
   - Keep it between **27 and 50 in.** Closer than 27 puts the robot outside the launch zone, and the Limelight can't see the tags under the cell.
   - The code clamps the value to that range.
5. Time a volley: from the first POLLEN leaving to the last one leaving, plus 0.3 s. That's `FEED_S`.

Both shooting spots are worked out from `SHOOT_DISTANCE_IN`: one facing the garden-side cell, one facing the flower-side cell. Init telemetry shows where they are.

## Step 6 – Flower bar (section 5)

Use the servo programmer or a small test OpMode to find:

- `BAR_UP`: the bar raised, inside the robot's starting size. The robot drives like this.
- `BAR_DOWN`: the bar almost touching the tiles. This is how it pulls POLLEN from the flower.
- `BAR_MOVE_S`: how long a full swing takes, plus 0.1 s. The goBILDA Torque servo turns about 60° per 0.25 s on the hub's 5 V, so the default swing (0.15 → 0.80, about 195°) takes about 0.8 s. The default is 0.9 s.

## Step 7 – Limelight (section 7)

1. Mount the camera so it sees the **bottom of the hive cells** from a shooting spot. The 4-tag cluster is on the underside of each cell.
2. Put the robot at the **flower-side spot** with that cell tipped **UP**. In **INIT**, telemetry should show **Flower-side cell: UP (3/4 or 4/4 tags)**.
3. Tip the hive the other way. The flower-side cell should show `-` (no tags), and the garden-side cell may show UP.
4. If a cell you can **see** is up shows only "seen" instead of UP:
   - Fewer than `MIN_TAGS` tags in view: aim the camera higher, or lower `MIN_TAGS` to 1.
   - Upside-down order: set `ROLL_CHECK = false`.
5. Check the **tag IDs** against your printed field (manual section 9.9, Figure 9-17). The defaults are red 30–33 / 34–37 and blue 38–41 / 42–45.
6. Optional: `USE_TAG_HEIGHT = true` also checks the tags are high (UP ≈ 41 in., DOWN ≈ 32.5 in.). This needs the camera's position on the robot entered in the Limelight web page, so only turn it on once the camera's mount and angle are final.
7. `IF_CAMERA_FAILS` decides what happens with the last 4 POLLEN if the camera never reads the hive:
   - `"KEEP"` (default): keep them for TeleOp.
   - `"FLOWER"`: launch at the flower-side spot.
   - `"GARDEN"`: launch at the garden-side spot.

## Step 8 – The route (section 8)

The defaults are the Largo positions already tested in the simulator. Change them only if the robot misses something:

- **Garden sweep not lined up with the POLLEN:** adjust `SWEEP_START_*` / `SWEEP_END_*`.
- **Not reaching the flower, or bumping it:** adjust `FLOWER_TURN_*` / `FLOWER_IN_*`. Blue has its own flower numbers (`BLUE_FLOWER_*`) because blue's flower is 1.5 in. off the mirror.
- **Partner robot in the way:**
  - Its partner drives through the flower-side lane early: set `PARTNER_CLEAR_S` (e.g. 6) so ours waits below it.
  - **Both robots plan to use the same flower:** decide who takes it. Only the first robot there gets POLLEN.
- **Parking:** the robot parks in the **lower** spot of our loading zone (`PARK_*`). If the partner parks there, use the upper spot.

Every pose is written for **RED**, in inches from the audience-side red corner:
- +x = toward the blue wall, +y = toward the rear wall.
- Heading 90 = facing the rear wall.

## Step 9 – First runs and timing (section 9)

Watch the telemetry. It shows:

| Line | What it tells you |
|---|---|
| **Time** | Seconds since START |
| **Step** | What it's doing now |
| **Hive decision** | What the Limelight decided at step 5 |
| **POLLEN held** | How many it holds, and "LAUNCHING" during a volley |
| **Flywheel** | Actual / target RPM |
| **Flower bar** | DOWN / up |
| **Pose** | x, y, heading from the Pinpoint |
| **Garden- / Flower-side cell** | What the camera sees under each cell |

Then:
1. Note the **Time** when it reaches the flower-side spot the second time (step 5).
2. If parking finishes after 30 s:
   - Lower `GARDEN_DETOUR_LATEST_S` (how late it may still drive to the garden-side spot).
   - Lower `LAST_VOLLEY_START_S`.
   - Lower `PARK_AT_S` – about 3.5 s before 30 for the drive to park.
3. If the intake misses POLLEN, raise `GARDEN_INTAKE_S` / `FLOWER_INTAKE_S`.

## Step 10 – Test it in the simulator first

1. Open the AUTO simulator, choose **1 robot** and the **Red audience** card (or Blue audience).
2. **Upload** `AutoSettings.java`, `FixedShooterAuto.java` and `RedFixedShooterAuto.java` (or `BlueFixedShooterAuto.java`) **together**. The card should say *Pedro Pathing 3: 8 paths, … 1 servo*.
3. On the card, open **Advanced customization → AprilTag recognition** and choose **Limelight 3A**. Without a camera chosen, the simulated robot can't read the hive at step 5.
4. Under **Servos**, check that **flowerBar** is a **goBILDA Torque** servo.
5. Press **Play**. You should see 4 preloads launched, 4 garden POLLEN, 4 launched at the flower-side spot, 4 pulled from the flower, the Limelight reading the hive, the last 4 launched, and parking.
6. Try **2 robots** too. If the partner's code also goes for the rear flower, it empties it first – plan the two AUTOs together.

## Troubleshooting

| Problem | Fix |
|---|---|
| Won't compile: `com.pedropathing.ivy...` not found | Ivy isn't installed (step 1.2) |
| Won't compile: `Constants` / `create` not found | Change the import or `create(...)` to match your Pedro setup (step 2) |
| Won't compile on another Pedro 3 / Ivy version | Check that version's names for `line`, `path`, `follow`, `sequential`, `race`, `lazy`, `waitUntil`, `waitMs`, `instant`, `Command.build()` at pedropathing.com |
| Drives the right shape but in the wrong place | Pedro/Pinpoint tuning, or the robot wasn't on the start spot (touching the wall, centered on our hive, intake toward it) |
| Flywheel never "at speed", volleys skipped | Encoder cable not plugged in, or `FLYWHEEL_RPM` above what the motor reaches – lower it or raise `RPM_TOLERANCE` |
| POLLEN fall short / go over | Adjust `SHOOT_DISTANCE_IN` (step 5) – or `FLYWHEEL_RPM`, then re-measure the distance |
| Always goes to the garden-side spot | The camera doesn't see the flower-side cell's tags – check step 7 |
| Bar hits the flower, or the robot drives with it down | `BAR_DOWN` / `BAR_UP` / `BAR_MOVE_S` (step 6) |
| Parks too late | Step 9 |

*Written from the Pedro Pathing 3 and Ivy documentation (pedropathing.com) and checked against copies of those libraries' calls, with every branch run in a step-by-step test and in the BIOBUZZ simulator. Compile it in Android Studio before the first real run.*
