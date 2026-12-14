# Limelight + turret auto-aim and auto-shoot (private test site only)

Open **index.html** → the gold **✏️ Draw a path (Pedro Pathing 3)** button in **Your robot’s code** on the card → pick a point. These buttons are under "At this point":

| Button | What the robot does | Java it writes |
|---|---|---|
| **+ Look for AprilTags** | Waits until the Limelight sees 2+ hive tags | `waitUntil(() -> drawnLookForTags(T))` |
| **+ Hive up or down?** | Reads which cell is tipped UP (and which side) | `waitUntil(() -> drawnCheckHive(T))` |
| **+ Turret auto-aim on / off** | From here on, whenever the Limelight sees our tipped-UP cell, the turret turns to the centre of it and the flywheel holds the RPM for that distance. It does not launch by itself. | `drawnAutoAimOn = true/false` + `drawnAutoShootLoop()` in `loop()` |
| **+ Auto-shoot here** | Stops and aims at the UP cell. Launches only when it is aimed, in range and the flywheel is at speed. | `waitUntil(() -> drawnAutoShoot(T))` |
| **+ Auto-shoot on / off** | Keeps driving; fires one volley as soon as it is aimed, in range and at speed | `drawnAutoShootOn = true/false` |
| **+ Launch all** (optional "only if UP") | Runs **every** intake and transfer and the kicker together, so every ball is pushed into the flywheel | `launchAllDrawn()` / `launchAllIfUpDrawn()` |

The **Look** and **Hive** steps also have a **"then auto-shoot"** checkbox.

## The robot launches only when all three are true
1. **Aimed:** the turret points at the centre of the UP cell's tags, within the aim tolerance, held for the steady time.
2. **In range:** the distance from the Limelight is between "Launch only from" and "…up to".
3. **At speed:** the flywheel is within the RPM tolerance of the RPM for that distance.

Then the intake(s), transfer(s) and kicker run together for the feed time. A servo kicker kicks back and forth; a CR-servo kicker spins. After that everything stops and the kicker goes back to rest. Driver Station telemetry shows each check: "AIMED / turning", "in range / OUT OF RANGE" and "at speed / spinning up".

## 🎯 Auto-shoot settings (one set per robot slot, saved in this browser)
- **Aiming:** turret or no aiming, servo names (1 or 2, 2nd reversed), centre position, degrees per servo range, aim offset (0 = centre of the cell), turret limit, aim gain, tolerance and steady time.
- **Flywheel speed:** fixed RPM or RPM from distance (near/far distance and RPM; Limelight height, tilt and tag height), RPM tolerance, and the launch distance window.
- **Push everything into the flywheel:** intake and transfer names (several names separated by commas; empty = the robot's own), power, kicker name and type (servo / CR servo / none), rest and push positions, time per kick, and how long to feed.
- **When to launch:** give-up time, what to do if not ready in time, whether "Auto-shoot on" only fires when (nearly) stopped, and the Limelight pipeline.

Names that aren't in the robot configuration are skipped (`hardwareMap.tryGet`), so a robot without a kicker still works. Teams' code never leaves the browser, and nothing here is on the public site.
