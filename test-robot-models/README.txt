BIOBUZZ simulator – test robot models for the CAD upload (private test site)

Pick one of these on a robot card: "Your robot's CAD model" -> Choose File.
The simulator reads the model, works out the mechanisms and sets the card.

robotA_fixed_back.stl        STL, no part names. Expect: fixed shooter facing the back (flywheel at the back, 96 mm),
                             roller intake at the front (2 rollers), roller / compliant-wheel transfer.
robotB_turret_named.glb      GLB with part names (like an Onshape export). Expect: turret shooter in the middle,
                             roller intake at the front, belt conveyor transfer – all "sure".
robotB_turret_unnamed.stl    The same robot as an STL with no names. Expect: turret, roller intake, ramp (a belt with
                             no name looks like a sloped plate).
robotC_front_spindexer.obj   OBJ in cm with generic Fusion body names. Expect: fixed shooter facing the front,
                             compliant-wheel intake (8 wheels on 2 axles), rotating indexer (spindexer).

These are simple made-up robots (boxes and cylinders) for testing – try your own team's export next.

robotD_full_named.glb        GLB with part names. Expect everything "sure": turret shooter with 2 flywheels (96 mm),
                             hood (backspin, launch about 50 deg), roller intake at the front, belt transfer, mecanum drive
                             (about 106 mm), 6 servos (2 turret, intake pivot, hood, kicker, flower bar), 7 motors
                             (4 drive, intake, transfer, flywheel), Limelight at the front, 2 odometry pods + Pinpoint,
                             flower bar, Control Hub.
robotD_full_unnamed.stl      The same robot with no names. Expect the same, marked "likely" – except the flower bar
                             (shape only, so its servo shows "job unknown") and the Control Hub (names only).
