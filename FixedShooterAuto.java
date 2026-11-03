package org.firstinspires.ftc.teamcode;

import static com.pedropathing.api.Paths.*;
import static com.pedropathing.ivy.Scheduler.schedule;
import static com.pedropathing.ivy.commands.Commands.*;
import static com.pedropathing.ivy.groups.Groups.*;
import static com.pedropathing.ivy.pedro.PedroCommands.*;
import static org.firstinspires.ftc.teamcode.AutoSettings.*;

import com.pedropathing.api.PoseFactory;
import com.pedropathing.follower.Follower;
import com.pedropathing.ivy.Command;
import com.pedropathing.ivy.Scheduler;
import com.pedropathing.math.Pose;
import com.pedropathing.paths.Path;
import com.qualcomm.hardware.limelightvision.LLResult;
import com.qualcomm.hardware.limelightvision.LLResultTypes;
import com.qualcomm.hardware.limelightvision.Limelight3A;
import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.hardware.DcMotor;
import com.qualcomm.robotcore.hardware.DcMotorEx;
import com.qualcomm.robotcore.hardware.DcMotorSimple;
import com.qualcomm.robotcore.hardware.DistanceSensor;
import com.qualcomm.robotcore.hardware.Servo;
import com.qualcomm.robotcore.util.ElapsedTime;

import org.firstinspires.ftc.robotcore.external.navigation.DistanceUnit;
import org.firstinspires.ftc.teamcode.pedro.Constants;

/**
 * Largo Robotics - BIOBUZZ AUTO for a robot with a FIXED shooter that launches out the front, over the intake.
 *
 *   >>> DON'T EDIT THIS FILE - put your numbers in AutoSettings.java. <<<
 *   Use RedFixedShooterAuto or BlueFixedShooterAuto on the Driver Station.
 *
 * The routine (see AutoSettings for the full list):
 *   preloads -> garden -> flower-side spot -> flower -> Limelight: flower-side cell UP? launch : garden-side spot -> park
 *
 * HOW IT WORKS
 *   Pedro Pathing 3 drives (Paths.line(...)), and Ivy commands put the steps in order (sequential(...)).
 *   Each mechanism (intake, transfer, flywheel, bar) runs its own little state machine in Robot.update(),
 *   which loop() calls every cycle; the commands only start things and wait for them to finish.
 *
 *   A VOLLEY ALWAYS LAUNCHES ALL 4 POLLEN: once the transfer starts pushing, it runs for FEED_S and can't be cut
 *   short. The robot never drives during a volley, and a volley only starts if it AND parking still fit.
 *
 *   THE FLOWER BAR IS DOWN ONLY AT THE FLOWER. It goes down (and the robot waits BAR_MOVE_S) right before the
 *   flower intake and goes up (and the robot waits again) before the robot drives anywhere else.
 *
 *   THE LIMELIGHT reads the 4-tag AprilTag cluster under each of our cells every loop. A cell reads UP when at
 *   least MIN_TAGS of its tags are in view (right-side up, steady for CONFIRM_S); facing a cell from its shooting
 *   spot and seeing none of its tags for CHECK_S means it's DOWN (an UP cell's cluster faces you, a DOWN cell's
 *   cluster is edge-on).
 *
 * Needs: Pedro Pathing 3 (pedropathing.com/docs/pathing/installation) with your tuned Constants.java (Pinpoint
 * localizer with your two goBILDA odometry pods), and Ivy: implementation 'com.pedropathing.ivy:pedro:1.1.1'.
 */
public abstract class FixedShooterAuto extends OpMode {

    /** True for the red OpMode, false for blue. */
    protected abstract boolean red();

    // ============================================== poses ==============================================
    private final PoseFactory deg = PoseFactory.degrees();
    private final PoseFactory rad = PoseFactory.radians();

    /** A pose written for RED (x, y in inches, heading in degrees); turned 180 degrees for blue. */
    private Pose P(double x, double y, double h) {
        return red() ? deg.of(x, y, h) : deg.of(FIELD_SIZE_IN - x, FIELD_SIZE_IN - y, h + 180);
    }

    /** Where a pose would be if we were red (so one set of red rules works for both alliances). */
    private double redX(Pose p) { return red() ? p.x() : FIELD_SIZE_IN - p.x(); }
    private double redY(Pose p) { return red() ? p.y() : FIELD_SIZE_IN - p.y(); }

    private Pose start, gardenShot, gardenApproach, sweepStart, sweepEnd, sideLow, sideHigh, flowerLaneIn, flowerShot;
    private Pose flowerTurn, flowerIn, flowerBack, underTurn, parkStep, park;

    private void buildPoses() {
        double d = Math.max(27, Math.min(50, SHOOT_DISTANCE_IN));        // keep the spots inside the launch zones
        start          = P(START_X, START_Y, START_HEADING);
        gardenShot     = P(SHOOT_X, GARDEN_CELL_Y - d, 90);               // facing the garden-side cell
        flowerShot     = P(SHOOT_X, FLOWER_CELL_Y + d, 270);              // facing the flower-side cell, near the flower
        gardenApproach = P(GARDEN_APPROACH_X, GARDEN_APPROACH_Y, GARDEN_APPROACH_HEADING);
        sweepStart     = P(SWEEP_START_X, SWEEP_START_Y, SWEEP_HEADING);
        sweepEnd       = P(SWEEP_END_X, SWEEP_END_Y, SWEEP_HEADING);
        sideLow        = P(SIDE_LANE_X, 38, 270);                        // up the side of the hive, outside the frame legs
        sideHigh       = P(SIDE_LANE_X, 102, 270);
        flowerLaneIn   = P(SHOOT_X, 102, 270);                           // just below the flower-side spot (partner wait)
        flowerTurn     = P(FLOWER_TURN_X, FLOWER_TURN_Y, FLOWER_HEADING);
        flowerIn       = red() ? P(FLOWER_IN_X, FLOWER_IN_Y, FLOWER_HEADING)   : deg.of(BLUE_FLOWER_IN_X, BLUE_FLOWER_IN_Y, FLOWER_HEADING + 180);
        flowerBack     = red() ? P(FLOWER_IN_X, FLOWER_BACK_Y, FLOWER_HEADING) : deg.of(BLUE_FLOWER_IN_X, BLUE_FLOWER_BACK_Y, FLOWER_HEADING + 180);
        underTurn      = P(SHOOT_X - 1, Math.min(110, FLOWER_CELL_Y + d - 6), 90);  // turn around above the frame
        parkStep       = P(PARK_STEP_X, PARK_Y, PARK_HEADING);
        park           = P(PARK_X, PARK_Y, PARK_HEADING);
    }

    // ============================================== paths ==============================================
    // Each path: line(from, to) plus how the heading changes - linear(a, b) turns from a's heading to b's,
    // constant(a) keeps a's heading the whole way.

    private Path toGardenShot()   { return line(start, gardenShot).constant(start); }                // 1. straight ahead
    private Path toGarden() {                                                                         // 2. to the garden
        return path(line(gardenShot, gardenApproach).linear(gardenShot, gardenApproach),
                    line(gardenApproach, sweepStart).constant(gardenApproach));
    }
    private Path sweepGarden()    { return line(sweepStart, sweepEnd).constant(sweepStart); }        // 2. intake on
    private Path toFlowerSide() {                                                                     // 3. up the side
        return path(line(sweepEnd, gardenApproach).constant(sweepEnd),
                    line(gardenApproach, sideLow).linear(gardenApproach, sideLow),
                    line(sideLow, sideHigh).constant(sideLow),
                    line(sideHigh, flowerLaneIn).constant(sideLow));
    }
    private Path intoFlowerShot() { return line(flowerLaneIn, flowerShot).constant(flowerLaneIn); } // 3. the flower-side spot
    private Path toFlowerTurn()   { return line(flowerShot, flowerTurn).linear(flowerShot, flowerTurn); } // 4.
    private Path intoFlower()     { return line(flowerTurn, flowerIn).constant(flowerIn); }          // 4. bar down, intake on
    private Path backToFlowerShot() {                                                                 // 5. back out, then
        return path(line(flowerIn, flowerBack).constant(flowerIn),                                    //    turn on the way
                    line(flowerBack, flowerShot).linear(flowerIn, flowerShot));
    }
    private Path flowerSpotToGardenSpot() {                                                           // 5. cell DOWN:
        if (GO_UNDER_HIVE) {                                                                          //    turn around above
            return path(line(flowerShot, underTurn).linear(flowerShot, underTurn),                   //    the frame, then
                        line(underTurn, gardenShot).constant(underTurn));                             //    straight under it
        }
        Pose a = P(SIDE_LANE_X, 106, 270), b = P(SIDE_LANE_X, 38, 270), c = P(SHOOT_X, 20, 90);      //    or around the side
        return path(line(flowerShot, a).linear(flowerShot, a), line(a, b).constant(a),
                    line(b, c).linear(a, c), line(c, gardenShot).constant(c));
    }

    /** 6. Park from wherever the robot is: around the outside of the hive frame, never through it. */
    private Path parkFrom(Pose here) {
        double x = redX(here), y = redY(here);
        Pose from = rad.of(here.x(), here.y(), here.heading());
        if (Math.abs(x - SHOOT_X) < 9 && y > 43 && y < 106) {           // under the hive: straight out the flower side first
            Pose out = P(x, 106, red() ? Math.toDegrees(here.heading()) : Math.toDegrees(here.heading()) - 180);
            Pose side = P(SIDE_LANE_X, 106, 90);
            return path(line(from, out).constant(from), line(out, side).linear(from, side),
                        line(side, parkStep).constant(side), line(parkStep, park).constant(parkStep));
        }
        if (y < 72 && x > SIDE_LANE_X + 4) {                             // garden side, in front of the hive: out to the lane
            Pose out = P(SIDE_LANE_X, 42, 90);
            return path(line(from, out).linear(from, out), line(out, parkStep).constant(out),
                        line(parkStep, park).constant(parkStep));
        }
        if (y >= 72 && x > SIDE_LANE_X + 4) {                            // flower side: over to the lane above the frame
            Pose out = P(SIDE_LANE_X, Math.max(y, 106), 90);
            return path(line(from, out).linear(from, out), line(out, parkStep).constant(out),
                        line(parkStep, park).constant(parkStep));
        }
        return path(line(from, parkStep).linear(from, parkStep), line(parkStep, park).constant(parkStep));
    }

    // ============================================= commands ============================================
    /** Launch every POLLEN the robot holds (only if there is time for the volley and parking). */
    private Command volley(String where) {
        return Command.build()
                .setStart(() -> {
                    step = "launch – " + where;
                    if (now() <= LAST_VOLLEY_START_S) robot.shootAll();
                    else step = "too late to launch – keeping the POLLEN";
                })
                .setDone(() -> !robot.shooterBusy());
    }

    /** Flower bar down, then wait BAR_MOVE_S for it to get there. */
    private Command barDown() {
        return sequential(instant(() -> { robot.bar.setPosition(BAR_DOWN); robot.barMoved(true); }),
                          waitMs((long) (BAR_MOVE_S * 1000)));
    }
    /** Flower bar up, then wait BAR_MOVE_S before the robot drives. */
    private Command barUp() {
        return sequential(instant(() -> { robot.bar.setPosition(BAR_UP); robot.barMoved(false); }),
                          waitMs((long) (BAR_MOVE_S * 1000)));
    }
    private Command label(String s) { return instant(() -> step = s); }

    private Command markTime() { return instant(() -> stepStart = timer.seconds()); }

    /** At the flower-side spot: look at the cell, then launch here, or go to the garden-side spot. */
    private Command decideAndLaunch() {
        return sequential(
                label("5. Limelight: is the flower-side cell UP?"), markTime(),
                waitUntil(() -> hive.flowerUp() || hive.flowerDown() || timer.seconds() >= stepStart + CHECK_S + 1.5),
                lazy(() -> {
                    decision = hive.flowerUp() ? "UP – launch here"
                             : hive.flowerDown() ? "DOWN – go to the garden-side spot"
                             : "camera didn't see the hive – " + IF_CAMERA_FAILS;
                    boolean here = hive.flowerUp() || (!hive.flowerDown() && "FLOWER".equals(IF_CAMERA_FAILS));
                    boolean other = hive.flowerDown() || (!hive.flowerUp() && "GARDEN".equals(IF_CAMERA_FAILS));
                    if (other && now() > GARDEN_DETOUR_LATEST_S) {      // no time to drive over, launch AND park
                        decision += " – too late, keeping the POLLEN";
                        return label("5. too late for the garden-side spot – keeping the POLLEN");
                    }
                    if (here)  return volley("flower-side cell");
                    if (other) return sequential(label("5. to the garden-side spot"), follow(follower, flowerSpotToGardenSpot()),
                                                 volley("garden-side cell"));
                    return label("5. keeping the POLLEN for TeleOp");
                }));
    }

    private Command routine() {
        return sequential(
                instant(robot::spinUpIfKept),
                // 1. the 4 preloads into the garden-side cell (it starts UP)
                label("1. to the garden-side spot"), follow(follower, toGardenShot()),
                volley("garden-side cell (preloads)"),
                // 2. the garden
                label("2. to the garden"), follow(follower, toGarden()),
                instant(robot::intakeOn), label("2. sweeping the garden"), follow(follower, sweepGarden()),
                race(waitUntil(robot::full), waitMs((long) (GARDEN_INTAKE_S * 1000))),   // until 4 are in (ball sensor) or time's up
                instant(robot::intakeOff),
                // 3. up the side of the hive to the flower-side spot, and launch
                label("3. to the flower-side spot"), follow(follower, toFlowerSide()),
                waitUntil(() -> now() >= PARTNER_CLEAR_S),
                follow(follower, intoFlowerShot()),
                volley("flower-side cell"),
                // 4. the flower: bar down, creep in with the intake on, bar up before driving
                label("4. to the flower"), follow(follower, toFlowerTurn()),
                label("4. bar down"), barDown(),
                instant(robot::intakeOn), label("4. intaking from the flower"), follow(follower, intoFlower()),
                race(waitUntil(robot::full), waitMs((long) (FLOWER_INTAKE_S * 1000))),   // until 4 are in (ball sensor) or time's up
                instant(robot::intakeOff),
                label("4. bar up"), barUp(),
                label("5. back to the flower-side spot"), follow(follower, backToFlowerShot()),
                // 5. the Limelight decides where the last 4 go
                decideAndLaunch(),
                // 6. park
                parkNow());
    }

    /** Park from here: intake off, bar up (and wait for it) if it's down, then drive to the park spot. */
    private Command parkNow() {
        return lazy(() -> {
            if (parking) return label(step);                  // already on the way (the routine's own park keeps going)
            parking = true;
            return sequential(label("6. parking"), instant(robot::intakeOff), robot.barIsDown ? barUp() : label("6. parking"),
                              follow(follower, parkFrom(follower.pose())), label("6. parked"));
        });
    }

    // ============================================ the OpMode ===========================================
    private Follower follower;
    private Robot robot;
    private Hive hive;
    private final ElapsedTime timer = new ElapsedTime();
    private double stepStart = 0;
    private String step = "waiting for START", decision = "-";
    private boolean parking = false;

    private double now() { return timer.seconds(); }

    @Override public void init() {
        Scheduler.reset();
        follower = Constants.create(hardwareMap);
        robot = new Robot();
        robot.bar.setPosition(BAR_UP);           // the flower bar starts raised (inside the starting size)
        robot.limelightStart();                  // reading the hive already during INIT (shows on telemetry)
        hive = new Hive();
        buildPoses();
        follower.setPose(start);
        follower.update();
    }

    @Override public void init_loop() {
        hive.read();
        telemetry.addData("Alliance", red() ? "RED" : "BLUE");
        telemetry.addLine("Start: touching the " + (red() ? "audience" : "rear") + " wall, centered on our hive, intake toward it.");
        telemetry.addData("Shooting distance", "%.0f in. (spots at y = %.0f and %.0f, red side)",
                Math.max(27, Math.min(50, SHOOT_DISTANCE_IN)), GARDEN_CELL_Y - SHOOT_DISTANCE_IN, FLOWER_CELL_Y + SHOOT_DISTANCE_IN);
        hive.telemetry();
        telemetry.update();
    }

    @Override public void start() {
        timer.reset();
        hive.flowerUpSince = -1;
        hive.flowerNoTagsSince = -1;
        // the routine, with a safety: at PARK_AT_S stop whatever is happening (after a volley that has started)
        // and park from wherever the robot is
        schedule(sequential(
                race(routine(), waitUntil(() -> now() >= PARK_AT_S && !robot.shooterBusy() && !parking)),
                parkNow()));
    }

    @Override public void loop() {
        follower.update();
        Scheduler.execute();
        robot.update();
        hive.read();
        Pose p = follower.pose();
        telemetry.addData("Time", "%.1f s", now());
        telemetry.addData("Step", step);
        telemetry.addData("Hive decision", decision);
        telemetry.addData("POLLEN held", "%d%s", robot.held, robot.shooterBusy() ? (robot.feeding ? " – LAUNCHING" : " – spinning up") : "");
        telemetry.addData("Flywheel", "%.0f / %.0f RPM", robot.rpm(), FLYWHEEL_RPM);
        telemetry.addData("Flower bar", "%s%s", robot.barIsDown ? "DOWN" : "up", robot.barReady() ? "" : " (moving)");
        telemetry.addData("Pose", "x %.1f  y %.1f  heading %.0f", p.x(), p.y(), Math.toDegrees(p.heading()));
        hive.telemetry();
        telemetry.update();
    }

    @Override public void stop() {
        robot.stopAll();
    }

    // ====================================== the robot's mechanisms =====================================
    /** Intake, transfer, flywheel, flower bar - each runs on its own from update(). */
    private class Robot {
        final DcMotorEx intake, transfer, flywheel;
        final Servo bar;
        final DistanceSensor ballSensor;
        final Limelight3A limelight;
        final ElapsedTime shotTimer = new ElapsedTime(), barTimer = new ElapsedTime();
        int held = 4;                     // the 4 preloaded POLLEN
        boolean intaking = false, spinning = false, waitingForSpeed = false, feeding = false, barIsDown = false;
        boolean ballInView = false;
        int counted = 0;

        Robot() {
            intake   = hardwareMap.get(DcMotorEx.class, INTAKE_MOTOR);
            transfer = hardwareMap.get(DcMotorEx.class, TRANSFER_MOTOR);
            flywheel = hardwareMap.get(DcMotorEx.class, FLYWHEEL_MOTOR);
            intake.setDirection(INTAKE_REVERSED ? DcMotorSimple.Direction.REVERSE : DcMotorSimple.Direction.FORWARD);
            transfer.setDirection(TRANSFER_REVERSED ? DcMotorSimple.Direction.REVERSE : DcMotorSimple.Direction.FORWARD);
            flywheel.setDirection(FLYWHEEL_REVERSED ? DcMotorSimple.Direction.REVERSE : DcMotorSimple.Direction.FORWARD);
            intake.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
            transfer.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);    // a stopped transfer holds the POLLEN
            flywheel.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.FLOAT);
            flywheel.setMode(DcMotor.RunMode.RUN_USING_ENCODER);
            bar = hardwareMap.get(Servo.class, BAR_SERVO);
            DistanceSensor s = null;
            if (!BALL_SENSOR.isEmpty()) {
                try { s = hardwareMap.get(DistanceSensor.class, BALL_SENSOR); } catch (Exception e) { s = null; }
            }
            ballSensor = s;
            limelight = hardwareMap.get(Limelight3A.class, LIMELIGHT);
            limelight.pipelineSwitch(LIMELIGHT_PIPELINE);
            barTimer.reset();
        }

        void limelightStart() { limelight.start(); }

        // ---- flywheel ----
        double targetTps() { return FLYWHEEL_RPM * FLYWHEEL_TICKS_PER_REV / 60.0; }
        double rpm()       { return flywheel.getVelocity() * 60.0 / FLYWHEEL_TICKS_PER_REV; }
        void spinUp()      { flywheel.setVelocity(targetTps()); spinning = true; }
        void spinUpIfKept() { if (KEEP_FLYWHEEL_SPINNING) spinUp(); }
        boolean atSpeed()  { return spinning && Math.abs(rpm() - FLYWHEEL_RPM) <= RPM_TOLERANCE; }

        /** Launch everything held: spin up, then run the transfer (and intake) for FEED_S. Never cut short. */
        void shootAll() {
            if (held == 0 || waitingForSpeed || feeding) return;
            if (barIsDown) return;                       // never launch with the bar down
            intaking = false;
            spinUp();
            waitingForSpeed = true;
            shotTimer.reset();
        }
        boolean shooterBusy() { return waitingForSpeed || feeding; }

        // ---- intake ----
        void intakeOn() {
            if (held >= 4) return;                       // never control more than 4
            intaking = true;
            counted = 0;
        }
        void intakeOff() {
            if (intaking) {
                // with a ball sensor we know how many came in; without one, assume the robot filled up
                held = ballSensor != null ? Math.min(4, held + counted) : 4;
            }
            intaking = false;
        }
        boolean full() { return ballSensor != null && held + counted >= 4; }

        // ---- flower bar (the commands barDown() / barUp() move it; this keeps track of where it is) ----
        void barMoved(boolean down) { barIsDown = down; barTimer.reset(); }
        boolean barReady() { return barTimer.seconds() >= BAR_MOVE_S; }

        /** Called every loop: runs the motors for whatever is happening now. */
        void update() {
            // volley: wait for the flywheel, then feed for FEED_S (committed once feeding starts)
            if (waitingForSpeed) {
                if (atSpeed()) { waitingForSpeed = false; feeding = true; shotTimer.reset(); }
                else if (shotTimer.seconds() > SPINUP_GIVE_UP_S) { waitingForSpeed = false; }   // keep the POLLEN
            } else if (feeding && shotTimer.seconds() >= FEED_S) {
                feeding = false;
                held = 0;
                if (!KEEP_FLYWHEEL_SPINNING) { flywheel.setVelocity(0); spinning = false; }
            }
            // counting POLLEN with the optional sensor; stop at 4
            if (intaking && ballSensor != null) {
                boolean near = ballSensor.getDistance(DistanceUnit.CM) < BALL_NEAR_CM;
                if (near && !ballInView) counted++;
                ballInView = near;
                if (held + counted >= 4) intakeOff();
            }
            // motor powers
            if (feeding) {
                transfer.setPower(TRANSFER_FEED_POWER);
                intake.setPower(INTAKE_FEED_POWER);
            } else if (intaking) {
                transfer.setPower(TRANSFER_INTAKE_POWER);
                intake.setPower(INTAKE_POWER);
            } else {
                transfer.setPower(0);
                intake.setPower(0);
            }
        }

        void stopAll() {
            intake.setPower(0);
            transfer.setPower(0);
            flywheel.setVelocity(0);
            limelight.stop();
        }
    }

    // ===================================== the Limelight and the hive ==================================
    /** Reads the AprilTag cluster under each of our cells every loop. */
    private class Hive {
        String gardenSees = "-", flowerSees = "-";
        int gardenTags = 0, flowerTags = 0;
        double gardenHeight = 0, flowerHeight = 0;
        double flowerUpSince = -1, flowerNoTagsSince = -1;
        boolean gardenUpNow = false, cameraWorks = false;   // cameraWorks: it has seen our hive's tags at least once (even before START)

        int[] gardenIds() { return red() ? RED_GARDEN_CELL_TAGS : BLUE_GARDEN_CELL_TAGS; }
        int[] flowerIds() { return red() ? RED_FLOWER_CELL_TAGS : BLUE_FLOWER_CELL_TAGS; }

        /** {tags seen, right-side up (1/0), average height in.} for one cell's cluster. */
        double[] cluster(int[] ids, LLResult r) {
            if (r == null || !r.isValid()) return new double[]{0, 0, 0};
            int n = 0, lo = Integer.MAX_VALUE, hi = Integer.MIN_VALUE;
            double loTx = 0, hiTx = 0, h = 0;
            for (LLResultTypes.FiducialResult t : r.getFiducialResults()) {
                int id = t.getFiducialId();
                boolean ours = false;
                for (int x : ids) if (x == id) ours = true;
                if (!ours) continue;
                n++;
                double tx = t.getTargetXDegrees();
                if (id < lo) { lo = id; loTx = tx; }
                if (id > hi) { hi = id; hiTx = tx; }
                if (USE_TAG_HEIGHT) h += t.getTargetPoseRobotSpace().getPosition().toUnit(DistanceUnit.INCH).z;
            }
            if (n == 0) return new double[]{0, 0, 0};
            return new double[]{n, (n >= 2 && hiTx > loTx) ? 1 : 0, h / n};
        }

        boolean reads(double[] c) {
            boolean up = c[0] >= MIN_TAGS && (!ROLL_CHECK || c[1] > 0);
            if (USE_TAG_HEIGHT) up = up && c[2] >= UP_TAG_HEIGHT_IN;
            return up;
        }

        void read() {
            LLResult r = robot.limelight.getLatestResult();
            double[] g = cluster(gardenIds(), r), f = cluster(flowerIds(), r);
            gardenTags = (int) g[0]; flowerTags = (int) f[0];
            gardenHeight = g[2]; flowerHeight = f[2];
            gardenUpNow = reads(g);
            boolean flowerUpNow = reads(f);
            gardenSees = gardenTags == 0 ? "-" : gardenUpNow ? "UP" : "seen";
            flowerSees = flowerTags == 0 ? "-" : flowerUpNow ? "UP" : "seen";
            double t = now();
            if (gardenTags > 0 || flowerTags > 0) cameraWorks = true;
            if (flowerUpNow) { if (flowerUpSince < 0) flowerUpSince = t; } else flowerUpSince = -1;
            if (flowerTags == 0) { if (flowerNoTagsSince < 0) flowerNoTagsSince = t; } else flowerNoTagsSince = -1;
        }

        /** The flower-side cell reads UP, steadily, and the garden-side cell doesn't. */
        boolean flowerUp() { return flowerUpSince >= 0 && now() - flowerUpSince >= CONFIRM_S && !gardenUpNow; }

        /** The flower-side cell is DOWN: the garden-side cell reads UP, or, facing it with a working camera (one that has
         *  seen our hive's tags at least once this match), none of its tags have been seen for CHECK_S. */
        boolean flowerDown() {
            if (gardenUpNow && flowerUpSince < 0) return true;
            return cameraWorks && flowerNoTagsSince >= 0 && now() - flowerNoTagsSince >= CHECK_S && now() - stepStart >= CHECK_S;
        }

        void telemetry() {
            telemetry.addData("Garden-side cell", "%s  (%d/4 tags%s)", gardenSees, gardenTags, USE_TAG_HEIGHT ? String.format("  %.1f in.", gardenHeight) : "");
            telemetry.addData("Flower-side cell", "%s  (%d/4 tags%s)", flowerSees, flowerTags, USE_TAG_HEIGHT ? String.format("  %.1f in.", flowerHeight) : "");
        }
    }
}
