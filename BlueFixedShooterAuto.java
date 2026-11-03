package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.Autonomous;

/** BLUE: start touching the rear wall, centered on our hive, intake toward it. Settings: AutoSettings.java */
@Autonomous(name = "BLUE Fixed Shooter AUTO", group = "BIOBUZZ")
public class BlueFixedShooterAuto extends FixedShooterAuto {
    @Override protected boolean red() { return false; }
}
