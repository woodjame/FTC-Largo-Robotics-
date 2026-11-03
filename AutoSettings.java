package org.firstinspires.ftc.teamcode;

/**
 * =====================================================================================================
 *  LARGO ROBOTICS - BIOBUZZ AUTO TEMPLATE (fixed front shooter + Limelight, Pedro Pathing 3.0)
 *
 *  >>> THIS IS THE ONLY FILE YOU NEED TO EDIT. <<<
 *
 *  Fill in each section from top to bottom. Every value says what it is, how to measure it, and what
 *  the starting value is. Values marked  MEASURE  are guesses until you test them on your robot.
 *  FixedShooterAuto.java reads everything from here - you don't need to change it.
 *
 *  THE ROUTINE (30 s AUTO, red shown - blue is the same route turned 180 degrees automatically):
 *    1. Drive forward to the GARDEN-SIDE shooting spot and launch the 4 preloaded POLLEN.
 *    2. Drive to the GARDEN and sweep it with the intake on (4 POLLEN).
 *    3. Drive up the side of the hive to the FLOWER-SIDE shooting spot (the one closest to the flower)
 *       and launch the 4 POLLEN.
 *    4. Lower the flower bar, creep into the FLOWER with the intake on (4 POLLEN), raise the bar.
 *    5. Back to the flower-side shooting spot. The Limelight reads the hive:
 *         flower-side cell tipped UP   -> launch the 4 POLLEN here
 *         flower-side cell tipped DOWN -> drive to the garden-side shooting spot and launch there
 *    6. Park.
 *    Safety: at PARK_AT_S the robot stops what it is doing and parks (a volley that has started
 *    always finishes first). A volley only starts before LAST_VOLLEY_START_S.
 *
 *  COORDINATES (Pedro, in inches): origin = the audience-side RED corner of the field,
 *    +x = toward the BLUE alliance wall, +y = toward the REAR wall (away from the audience),
 *    heading 0 = facing +x, 90 = facing the rear wall, 180 = facing the red wall, 270 = facing the audience.
 *    Write every pose for RED. Blue is turned 180 degrees for you (x -> 144-x, y -> 144-y, heading + 180).
 * =====================================================================================================
 */
public final class AutoSettings {
    private AutoSettings() {}

    // =================================================================================================
    // 1. HARDWARE NAMES - must match the names in the Driver Station robot configuration EXACTLY
    // =================================================================================================
    public static final String INTAKE_MOTOR   = "intake";     // 312 RPM motor on the full-width intake
    public static final String TRANSFER_MOTOR = "transfer";   // 312 RPM motor on the two chained rubber wheels that push POLLEN into the flywheel
    public static final String FLYWHEEL_MOTOR = "flywheel";   // 6000 RPM motor on the flywheel (plug its encoder in!)
    public static final String BAR_SERVO      = "flowerBar";  // goBILDA Torque servo on the 3-D printed bar across the intake
    public static final String LIMELIGHT      = "limelight";  // Limelight 3A
    public static final String BALL_SENSOR    = "";           // OPTIONAL distance sensor that sees each POLLEN come in ("" = none)
    // (Drive motors and the Pinpoint are set up in Pedro's Constants.java - see the guide, step 3.)

    // =================================================================================================
    // 2. MOTOR DIRECTIONS - run the auto with the robot on a block; flip any motor that spins the wrong way
    // =================================================================================================
    public static final boolean INTAKE_REVERSED   = false;  // true if the intake spits POLLEN out instead of pulling them in
    public static final boolean TRANSFER_REVERSED = false;  // true if the transfer wheels push POLLEN down instead of up
    public static final boolean FLYWHEEL_REVERSED = false;  // true if the flywheel spins backwards (POLLEN drop out the back)

    // =================================================================================================
    // 3. INTAKE AND TRANSFER (both 312 RPM motors, power -1.0 .. 1.0)
    // =================================================================================================
    public static final double INTAKE_POWER          = 1.0;  // intake power while picking up POLLEN
    public static final double TRANSFER_INTAKE_POWER = 0.0;  // transfer power while picking up. Leave 0 if POLLEN wait in the robot
                                                             //   below the transfer wheels. If they need help moving up, try 0.2 -
                                                             //   but never so fast that a POLLEN touches the flywheel.
    public static final double TRANSFER_FEED_POWER   = 1.0;  // transfer power while launching (pushes POLLEN into the flywheel)
    public static final double INTAKE_FEED_POWER     = 1.0;  // intake power while launching (keeps the last POLLEN moving up)
    public static final double BALL_NEAR_CM          = 6.0;  // only with BALL_SENSOR: a POLLEN is closer than this to the sensor

    // =================================================================================================
    // 4. FLYWHEEL (goBILDA 6000 RPM motor: 28 encoder ticks per motor turn)
    //    The shooter angle is FIXED, so the distance is controlled by WHERE the robot stops (section 6).
    //    Pick one flywheel speed, then find the distance it scores from (section 6, SHOOT_DISTANCE_IN).
    // =================================================================================================
    public static final double FLYWHEEL_RPM           = 3600;  // MEASURE - flywheel motor speed for launching
    public static final double FLYWHEEL_TICKS_PER_REV = 28;    // goBILDA 6000 RPM (1:1) = 28. Change only for a different motor.
    public static final double RPM_TOLERANCE          = 100;   // "at speed" when within this many RPM of FLYWHEEL_RPM
    public static final double SPINUP_GIVE_UP_S       = 2.0;   // flywheel not at speed after this long: skip the volley, keep the POLLEN
    public static final double FEED_S                 = 1.6;   // MEASURE - seconds the transfer runs per volley: time from the first
                                                               //   POLLEN leaving to the last one leaving, plus 0.3 s
    public static final boolean KEEP_FLYWHEEL_SPINNING = true; // true = flywheel stays on all AUTO (faster volleys, uses more battery)

    // =================================================================================================
    // 5. FLOWER BAR (goBILDA Torque servo, positions 0.0 .. 1.0)
    //    Find the positions with the servo programmer or a test OpMode. The bar must be UP whenever the
    //    robot drives, and DOWN (almost touching the tiles) only while the robot intakes from the flower.
    // =================================================================================================
    public static final double BAR_UP     = 0.15;  // MEASURE - bar raised (start of the match and driving)
    public static final double BAR_DOWN   = 0.80;  // MEASURE - bar almost on the tiles (flower intake)
    public static final double BAR_MOVE_S = 0.90;  // MEASURE - seconds for the bar to go all the way up or down. The goBILDA
                                                   //   Torque servo turns about 60 degrees per 0.25 s on the hub's 5 V, so
                                                   //   0.15 -> 0.80 (about 195 degrees) takes about 0.8 s. Time yours and add 0.1 s.

    // =================================================================================================
    // 6. SHOOTING SPOTS - where the robot stops to launch. The shooter can't change its angle, so it must
    //    launch from the same distance every time. Both spots face their cell straight on.
    //
    //    HOW TO FIND SHOOT_DISTANCE_IN: put the robot on the field facing a hive cell, launch 4 POLLEN at
    //    FLYWHEEL_RPM, and move it closer / farther until all 4 go in. Measure from the CENTER of the robot
    //    straight to the point on the tiles under the CENTER of that cell. That's SHOOT_DISTANCE_IN.
    //    Keep it between 27 and 50 in. (closer than 27 leaves the launch zone; much closer and the
    //    Limelight can't see the tags under the cell).
    // =================================================================================================
    public static final double SHOOT_DISTANCE_IN = 35;    // MEASURE - robot center to the spot under the cell's center
    public static final double SHOOT_X           = 60;    // left/right position of both spots (60 = straight in front of our cells)
    public static final double GARDEN_CELL_Y     = 63;    // where the garden-side cell's center is (y) - don't change
    public static final double FLOWER_CELL_Y     = 81;    // where the flower-side cell's center is (y) - don't change

    // =================================================================================================
    // 7. LIMELIGHT - reads the AprilTags under the hive cells to see which cell is tipped UP
    //    (pipeline = AprilTag, 36h11 family). You don't need the camera angle for this: from a shooting
    //    spot, an UP cell's 4-tag cluster faces the robot, and a DOWN cell's cluster is edge-on and can't
    //    be read. Check the robot-space numbers in telemetry once the camera is mounted (guide step 6).
    // =================================================================================================
    public static final int     LIMELIGHT_PIPELINE = 0;
    // Tag IDs under each cell (manual 9.9 and Figure 9-17 - CHECK these against your printed field).
    public static final int[]   RED_GARDEN_CELL_TAGS   = {34, 35, 36, 37};  // red cell, audience side
    public static final int[]   RED_FLOWER_CELL_TAGS   = {30, 31, 32, 33};  // red cell, rear side
    public static final int[]   BLUE_GARDEN_CELL_TAGS  = {42, 43, 44, 45};  // blue cell, rear side
    public static final int[]   BLUE_FLOWER_CELL_TAGS  = {38, 39, 40, 41};  // blue cell, audience side
    public static final int     MIN_TAGS          = 2;     // a cell reads UP only with at least this many of its 4 tags in view
    public static final boolean ROLL_CHECK        = true;  // also require the cluster right-side up (tag IDs left-to-right in order).
                                                           //   If telemetry says "upside down" for a cell you can SEE is up, set false.
    public static final double  CONFIRM_S         = 0.25;  // the cell must read UP steadily this long (a tipping hive won't count)
    public static final double  CHECK_S           = 0.75;  // seconds to look at the cell before deciding it is DOWN (no tags seen)
    public static final boolean USE_TAG_HEIGHT    = false; // true = ALSO require the tags to be high (needs the camera's position set
                                                           //   in the Limelight web page: "Robot space" camera pose). UP tags are about
    public static final double  UP_TAG_HEIGHT_IN  = 37;    //   41 in. above the tiles, DOWN tags about 32.5 in.
    /** What to do with the last 4 POLLEN if the camera never sees the hive: "KEEP" (keep them for TeleOp
     *  and park), "FLOWER" (launch at the flower-side spot anyway) or "GARDEN" (go launch at the garden-side spot). */
    public static final String  IF_CAMERA_FAILS   = "KEEP";

    // =================================================================================================
    // 8. ROUTE - written for RED: x and y in inches, heading in degrees. Start with these; adjust after a test run.
    // =================================================================================================
    // Starting spot: touching the audience wall, centered on our hive, intake toward it
    public static final double START_X = 60.5, START_Y = 8.75, START_HEADING = 90;
    // The garden: off the wall and turned toward it, then a sweep along the garden tape with the intake on
    public static final double GARDEN_APPROACH_X = 22, GARDEN_APPROACH_Y = 20,  GARDEN_APPROACH_HEADING = 180;
    public static final double SWEEP_START_X     = 20, SWEEP_START_Y     = 9.5, SWEEP_HEADING           = 180;
    public static final double SWEEP_END_X       = 12, SWEEP_END_Y       = 9.5;
    // The lane beside the hive on our alliance side (clear of the frame legs)
    public static final double SIDE_LANE_X = 34;
    // The flower: beside it facing it (the bar goes down here), pushed up to it, and straight back out
    public static final double FLOWER_TURN_X = 56,   FLOWER_TURN_Y = 118,   FLOWER_HEADING = 90;
    public static final double FLOWER_IN_X   = 48.5, FLOWER_IN_Y   = 127.5;
    public static final double FLOWER_BACK_Y = 121;
    // BLUE ONLY: blue's flower sits 1.5 in. off the mirror of red's - these are REAL blue poses (not mirrored)
    public static final double BLUE_FLOWER_IN_X = 97, BLUE_FLOWER_IN_Y = 16.6, BLUE_FLOWER_BACK_Y = 23;
    // Flower-side cell DOWN: true = drive straight under the hive to the garden-side spot (faster),
    //   false = go around by the side lane
    public static final boolean GO_UNDER_HIVE = true;
    // Parking: beside our loading zone at the parking spot's height, then into the LOWER spot, 2.5 in. off the wall
    public static final double PARK_STEP_X = 32, PARK_X = 14, PARK_Y = 95.5, PARK_HEADING = 90;

    // =================================================================================================
    // 9. TIMING (seconds from the start of AUTO)
    // =================================================================================================
    public static final double PARTNER_CLEAR_S     = 0;     // wait until this time before entering the flower-side spot (if your
                                                            //   partner drives through there first). 0 = don't wait.
    public static final double GARDEN_INTAKE_S     = 1.5;   // extra time at the end of the garden sweep for the last POLLEN
    public static final double FLOWER_INTAKE_S     = 1.5;   // time at the flower with the intake on
    public static final double LAST_VOLLEY_START_S = 24.5;  // no volley starts after this (it must finish AND the robot must park)
    public static final double GARDEN_DETOUR_LATEST_S = 21.5; // flower-side cell DOWN after this time: don't drive to the garden-side
                                                            //   spot (no time to get there, launch AND park) - keep the POLLEN and park
    public static final double PARK_AT_S           = 26.5;  // drop everything and park (about 3.5 s to get there)
    public static final double FIELD_SIZE_IN       = 144;   // the field is 144 in. (12 ft) square
}
