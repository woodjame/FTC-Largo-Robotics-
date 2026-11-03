package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.Autonomous;

/** RED: start touching the audience wall, centered on our hive, intake toward it. Settings: AutoSettings.java */
@Autonomous(name = "RED Fixed Shooter AUTO", group = "BIOBUZZ")
public class RedFixedShooterAuto extends FixedShooterAuto {
    @Override protected boolean red() { return true; }
}
