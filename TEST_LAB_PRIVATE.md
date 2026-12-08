# Test lab (private test site only)

Open any simulator page (AUTO, TeleOp, Full match) and click the yellow **TEST LAB** tab on the right edge.

- **Robot camera view**: turn it on, pick the robot, and choose *Small window* or *Full view*. It shows what the robot's camera sees in the 3-D view and boxes the AprilTags it can read (with ID and distance). The field of view comes from the camera chosen on the robot card (Limelight 3A 54.5°×42°, C270, C920). Height, forward offset, side offset and tilt are under *Camera mount (advanced)*.
- **Shot check**: every launch is re-flown with spin, without spin, and the launch speed that would centre the shot is found. Download as CSV.
- **Telemetry & report**: distance, average and top speed, time moving, turning, shots scored per robot, a speed chart, a score chart (TeleOp / match) and a path map. Download the telemetry as CSV or copy a summary for the engineering notebook.
- **Physics engine (advanced)**: *Realistic* = 6-DoF ball flight (position, velocity, spin) with RK4 steps, air drag, Magnus lift, spin decay and speed-dependent bounces; the aim solver uses the same drag. *Classic* = the original model. Ball weights and drag coefficient can be changed.
- **Field graphics (advanced)**: image-based (PBR) lighting, sharper shadows, BIOBUZZ signs, and the real tag36h11 AprilTag patterns (IDs 30–45). *Load the official field CAD* reads a local file in the browser only; never put that file on the public site.

**Simple view** (button in the header) tucks advanced controls into drop-down menus: *More tools* in the right column, *View options* under the field, *Fine-tune times & speeds* on robot cards, and *Controller & button setup* in TeleOp. Click it again for *All controls*.

Nothing in the Test lab sends data anywhere. Settings are kept in this browser only.
