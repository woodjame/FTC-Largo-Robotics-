/* BIOBUZZ simulator – CAD upload add-on (private test site only).
   - Puts "Your robot's CAD model" inside the "Your robot's code" box with an Upload CAD button.
   - 2-D (top / side) and 3-D previews of the model with every detected mechanism outlined.
   - Extra auto-detection on top of the built-in shooter / intake / transfer finder:
     drivetrain, hood + ball spin + launch angle, servos and what each one does, motors and what
     each one drives, cameras (Limelight / webcam), odometry pods, flower bar, slides / hang,
     electronics and sensors.
   Everything runs in the browser – the CAD file is never uploaded or sent anywhere. */
(function () {
  'use strict';
  if (!window.BB_CAD) return;

  var COL = {
    fly: '#FF8A3D', turret: '#F2D24A', intake: '#3DDC84', transfer: '#B98CFF', drive: '#5E6E8C',
    hood: '#FF6B6B', servo: '#FF5FCF', motor: '#A9B6CC', camera: '#4FD1FF', odo: '#7CE0C3',
    bar: '#FFA9E7', lift: '#C2E812', elec: '#8A97B0', sensor: '#FFE08A', claw: '#F59E5B', spin: '#E9D5FF'
  };
  window.BB_CADCOL = COL;
  var ROLE_NAME = {
    fly: 'flywheel', turret: 'turret', intake: 'intake', transfer: 'transfer', drive: 'drive wheels',
    hood: 'hood', servo: 'servos', motor: 'motors', camera: 'camera', odo: 'odometry',
    bar: 'flower bar', lift: 'slides / hang', elec: 'electronics', sensor: 'sensors', claw: 'claw / arm'
  };

  /* ---------- name rules (checked in this order) ---------- */
  var NAME = [
    ['elec', /control ?hub|expansion ?hub|servo ?hub|battery|power ?(switch|dist)|\bpdh\b|\bswitch ?panel/],
    ['odo', /odometry|odo ?pod|dead ?wheel|pinpoint|tracking ?wheel|\botos\b|swing ?arm ?pod/],
    ['camera', /limelight|camera|webcam|\bcam\b|c270|c920|arducam|husky ?lens|\bvision\b|\bll ?3|\bll ?4/],
    ['servo', /servo|axon|\bsrs\b|smart ?robot|2000-00\d\d|ds3218|hitec|\bhs-?\d{3}/],
    ['motor', /motor|yellow ?jacket|520[2-4]|core ?hex|hd ?hex|ultra ?planetary|neverest|rev-41-/],
    ['hood', /hood|deflector/],
    ['bar', /flower ?bar|tip(ping)? ?bar|bar ?arm|tipper|flipper/],
    ['lift', /slide|viper|linear ?(rail|ext)|extension|climb|hang|hook|ascent|winch|elevator/],
    ['sensor', /color ?sensor|distance ?sensor|\bsensor\b|rev-31|touch ?sensor|limit ?switch|beam ?break/],
    ['claw', /claw|gripper|\bgrip\b|wrist|pincher/],
    ['drive', /mecanum|omni ?wheel|drive ?wheel|traction|swerve|grip ?force|wheel ?pod/]
  ];
  function nameRole(n) { n = (n || '').toLowerCase(); for (var i = 0; i < NAME.length; i++) if (NAME[i][1].test(n)) return NAME[i][0]; return null; }
  // parts that are devices, not mechanisms – keep them out of the built-in intake / turret / transfer finder
  window.BB_CADNM = function (n) { var r = nameRole(n); return r === 'servo' || r === 'motor' || r === 'elec' || r === 'sensor'; };
  var KIND2ROLE = { fly: 'fly', turret: 'turret', intake: 'intake', belt: 'transfer', spindex: 'transfer', kicker: 'transfer', lift: 'transfer', ramp: 'transfer', hood: 'hood', drive: 'drive' };

  /* ---------- small geometry helpers ---------- */
  function ctr(ps) { var c = [0, 0, 0]; ps.forEach(function (p) { c[0] += p.c[0]; c[1] += p.c[1]; c[2] += p.c[2]; }); return ps.length ? c.map(function (v) { return v / ps.length; }) : null; }
  function boxDist(a, b) { var d = 0; for (var i = 0; i < 3; i++) { var g = Math.max(0, a.lo[i] - b.hi[i], b.lo[i] - a.hi[i]); d += g * g; } return Math.sqrt(d); }
  function grpDist(p, grp) { var m = 1e9; grp.forEach(function (q) { if (q !== p) m = Math.min(m, boxDist(p, q)); }); return m; }
  function sortedExt(p) { return p.ext.slice().sort(function (a, b) { return b - a; }); }
  function horiz(ax) { return Math.abs(ax[2]) < 0.35; }
  function upright(ax) { return Math.abs(ax[2]) > 0.9; }
  function inch(v) { return v.toFixed(1) + ' in.'; }
  function mm(v) { return Math.round(v * 25.4); }
  function where(c, L, W) {
    var f = c[0] > L / 6 ? 'front' : c[0] < -L / 6 ? 'back' : '';
    var s = c[1] > W / 6 ? 'left' : c[1] < -W / 6 ? 'right' : '';
    return f && s ? f + ' ' + s : (f || s || 'middle');
  }
  function conf(named, shape) { return named ? 'high' : shape ? 'medium' : 'low'; }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : (b || a + 's')); }

  /* ---------- the extra analysis ---------- */
  window.BB_CADX = function (det, tris, size) {
    if (!det || det.error || !det._parts) return det;
    var L = size.L, W = size.W, H = size.H;
    var P = det._parts;
    P.forEach(function (p) { p.nm = nameRole(p.name); p.r2 = p.role && p.role !== 'motor' ? p.role : null; if (p.role === 'motor') p.r2 = 'motor'; });
    // named parts the built-in pass did not place
    P.forEach(function (p) { if (!p.r2 && p.nm) p.r2 = p.nm; if (!p.r2 && p.kind && KIND2ROLE[p.kind]) p.r2 = KIND2ROLE[p.kind]; if (p.nm && ['servo', 'motor', 'camera', 'odo', 'elec', 'sensor'].indexOf(p.nm) >= 0) p.r2 = p.nm; });
    var free = function (p) { return !p.r2; };
    var fly = P.filter(function (p) { return p.r2 === 'fly'; });
    var flyC = ctr(fly);
    var flyD = 0; fly.forEach(function (p) { if (p.cyl) flyD = Math.max(flyD, p.cyl.D); });
    var intake = P.filter(function (p) { return p.r2 === 'intake'; });

    /* odometry pods (small wheels low down, inside the frame) */
    P.forEach(function (p) {
      if (!free(p) || !p.cyl) return;
      var c = p.cyl;
      if (horiz(c.axis) && c.D >= 1.15 && c.D <= 2.15 && c.len <= 1.1 && p.c[2] < 2.4 && Math.abs(p.c[1]) < W / 2 - 2.5 && Math.abs(p.c[0]) < L / 2 - 1.5) p.r2 = 'odo';
    });
    /* servos (box about 40 × 20 × 37 mm – goBILDA, Axon, REV) */
    P.forEach(function (p) {
      if (!free(p) || p.cyl || p.flat) return;
      var e = sortedExt(p);
      if (e[0] >= 1.05 && e[0] <= 2.3 && e[1] >= 0.8 && e[1] <= 1.7 && e[2] >= 0.5 && e[2] <= 0.98 && e[1] / e[2] >= 1.3 && p.c[2] > 0.8) { p.r2 = 'servo'; p.geo = true; }
    });
    /* camera the size of a Limelight 3 / 3A (about 97 × 56 × 22 mm) */
    P.forEach(function (p) {
      if (!free(p) || p.cyl) return;
      var e = sortedExt(p);
      if (e[0] >= 3.0 && e[0] <= 4.4 && e[1] >= 1.7 && e[1] <= 2.8 && e[2] >= 0.55 && e[2] <= 1.45 && p.c[2] > 3) { p.r2 = 'camera'; p.geo = true; }
    });
    /* hood: a plate / curved shell hugging the top (or bottom) of the flywheel */
    var hood = P.filter(function (p) { return p.r2 === 'hood'; });
    var under = [];
    if (flyC && !hood.length) {
      var R0 = flyD / 2 || 1.9;
      P.forEach(function (p) {
        if (!(free(p) || p.r2 === 'transfer') || p.r2 === 'fly') return;
        if (p.cyl && p.cyl.D < R0 * 2.4 && p.cyl.len < 3) return; // another wheel, not a shell
        var d = grpDist(p, fly);
        if (d > 3.8 || Math.max.apply(null, p.ext) < 1.4) return;
        var dz = p.c[2] - flyC[2], dxy = Math.hypot(p.c[0] - flyC[0], p.c[1] - flyC[1]);
        if (dz > 0.3 && dxy < R0 + 4) { p.r2 = 'hood'; p.geo = true; hood.push(p); }
        else if (dz < -R0 * 0.6 && dxy < R0 + 3 && p.flat) under.push(p);
      });
    }
    /* flower bar / slides / claw by name only (shapes are too varied) */

    var byRole = function (r) { return P.filter(function (p) { return p.r2 === r; }); };
    var extra = [], sets = [], setx = {}, rcfgx = {}, boxes = [];
    var drive = byRole('drive');

    var builtIn = { drive: !!det.drive, camera: !!(det.camera && det.camera.kind), odo: !!det.odo };
    P.forEach(function (p) { if (p.r2 === 'pod') p.r2 = 'odo'; });
    /* --- drivetrain --- */
    (function () {
      var o = { conf: 'low', text: '', why: '' };
      if (!drive.length) { o.text = 'No drive wheels found'; o.why = 'no part named mecanum / omni / wheel, and no wheels at the corners'; if (!builtIn.drive) extra.push(Object.assign({ role: 'drive', label: 'Drive' }, o)); return; }
      var whl = drive.filter(function (p) { return p.cyl && p.cyl.D >= 2; });
      var Ds = (whl.length ? whl : drive).filter(function (p) { return p.cyl; }).map(function (p) { return p.cyl.D; }).sort(function (a, b) { return a - b; });
      var D = Ds.length ? Ds[Math.floor(Ds.length / 2)] : null;
      var nm = drive.map(function (p) { return (p.name || '').toLowerCase(); }).join(' ');
      // rollers inside the wheel boxes tell mecanum from omni
      var mec = 0, omn = 0;
      var outer = [];
      P.forEach(function (q) {
        if (whl.indexOf(q) >= 0 || q.r2 === 'motor' || Math.max.apply(null, q.ext) > 1.6) return;
        if (q.cyl && q.cyl.D > 1) return;
        var w = whl.find(function (p) { return boxDist(p, q) < 0.15; });
        if (!w) return;
        var ai = [0, 1, 2].reduce(function (a, i) { return Math.abs(w.cyl.axis[i]) > Math.abs(w.cyl.axis[a]) ? i : a; }, 0);
        if (q.cyl) {
          var dot = Math.abs(q.cyl.axis[0] * w.cyl.axis[0] + q.cyl.axis[1] * w.cyl.axis[1] + q.cyl.axis[2] * w.cyl.axis[2]);
          if (dot > 0.45 && dot < 0.9) mec++; else if (dot < 0.3) omn++;
        } else {
          // no clean cylinder fit: how far the roller reaches along the axle tells the angle
          var r = q.ext[ai] / Math.max.apply(null, q.ext);
          if (r > 0.75) mec++; else if (r < 0.55) omn++;
        }
        q.r2 = 'drive';
        w.lo2 = w.lo2 || w.lo.slice(); w.hi2 = w.hi2 || w.hi.slice();
        for (var i = 0; i < 3; i++) { w.lo2[i] = Math.min(w.lo2[i], q.lo[i]); w.hi2[i] = Math.max(w.hi2[i], q.hi[i]); }
        w.ai = ai;
      });
      whl.forEach(function (w) { if (w.lo2) { var e = [0, 1, 2].filter(function (i) { return i !== w.ai; }).map(function (i) { return w.hi2[i] - w.lo2[i]; }); outer.push(Math.max(e[0], e[1])); } });
      if (outer.length) { outer.sort(function (a, b) { return a - b; }); D = outer[Math.floor(outer.length / 2)]; }
      var type = /mecanum/.test(nm) ? 'mecanum' : /omni/.test(nm) ? 'omni' : /swerve/.test(nm) ? 'swerve' : /traction|grip/.test(nm) ? 'traction' : mec > omn && mec >= 4 ? 'mecanum' : omn > mec && omn >= 4 ? 'omni' : null;
      var wheels = whl.length || drive.length;
      o.text = (type ? type[0].toUpperCase() + type.slice(1) + ' drive' : 'Drive') + ' – ' + plural(wheels, 'wheel') + (D ? ', ' + mm(D) + ' mm (' + D.toFixed(1) + ' in.)' : '');
      o.conf = conf(/mecanum|omni|swerve|traction|wheel/.test(nm), !!D);
      o.why = (/mecanum|omni|wheel/.test(nm) ? 'part names' : 'round parts low at the corners') + (type && !/mecanum|omni|swerve|traction/.test(nm) ? '; the angle of the small rollers says ' + type : '') + (!type ? '; rename the wheels “mecanum” or “omni” to tell the type' : '');
      if (builtIn.drive) {
        // the simulator's own drive finder already made a row – give it the better wheel count / size / type
        if (type || outer.length) { det.drive.text = o.text; det.drive.why = o.why; det.drive.conf = o.conf; if (D && D >= 2.4 && D <= 5.6) det.drive.wheelMm = mm(D); }
        return;
      }
      if (D && D >= 2.4 && D <= 5.6) { setx.wheelMm = mm(D); sets.push('Drive wheels ' + mm(D) + ' mm'); }
      extra.push(Object.assign({ role: 'drive', label: 'Drive' }, o));
    })();

    /* --- hood, ball spin, launch angle --- */
    (function () {
      if (!flyC) return;
      var o = { conf: 'low', text: '', why: '' };
      // two wheels stacked one above the other?
      var zs = fly.map(function (p) { return p.c[2]; }).sort(function (a, b) { return a - b; });
      var dual = fly.length >= 2 && zs[zs.length - 1] - zs[0] >= Math.max(1.2, flyD * 0.8);
      var named = hood.some(function (p) { return p.nm === 'hood' || p.kind === 'hood'; });
      var spin = null, ang = null;
      if (dual) { spin = 'dual'; o.text = 'Two flywheels, one above the other – the ball is squeezed between them (almost no spin)'; o.conf = 'medium'; o.why = 'flywheel wheels found at two heights'; }
      else if (hood.length) {
        spin = 'hood';
        // exit point of the hood → launch angle
        // launch direction: across the flywheel axle, away from where the balls come in
        var u = det.shooter && det.shooter.type === 'back' ? [-1, 0] : [1, 0];
        var fa = (fly.find(function (p) { return p.cyl; }) || {}).cyl;
        if (fa && horiz(fa.axis)) {
          var px = -fa.axis[1], py = fa.axis[0], pl = Math.hypot(px, py) || 1; px /= pl; py /= pl;
          var feed = ctr(P.filter(function (p) { return p.r2 === 'transfer'; })) || ctr(intake);
          if (feed) { var sd = (feed[0] - flyC[0]) * px + (feed[1] - flyC[1]) * py; u = sd > 0 ? [-px, -py] : [px, py]; }
          else if (u[0] * px + u[1] * py < 0) u = [-px, -py]; else u = [px, py];
        }
        var R = (flyD / 2 || 1.9) + 4.2, best = 1e9;
        if (tris) hood.forEach(function (p) {
          (p.ti || []).forEach(function (t) {
            for (var k = 0; k < 3; k++) {
              var i = t * 9 + k * 3, sx = (tris[i] - flyC[0]) * u[0] + (tris[i + 1] - flyC[1]) * u[1], sz = tris[i + 2] - flyC[2];
              if (Math.hypot(sx, sz) > R || sz < -0.2) continue;
              var phi = Math.atan2(sz, sx) * 180 / Math.PI;
              if (phi < best) best = phi;
            }
          });
        });
        if (best < 1e8) { var a = best - 90; if (a >= 15 && a <= 85) ang = Math.round(a); }
        o.text = 'Hood over the flywheel – the ball rolls up the hood with backspin' + (ang ? '; it leaves at about ' + ang + '° above level' : '');
        o.conf = conf(named, true);
        o.why = (named ? 'a part named “' + hood.find(function (p) { return p.nm === 'hood' || p.kind === 'hood'; }).name + '”' : 'a plate wrapped over the flywheel') + (ang ? '; angle from where the hood ends' : '');
      } else if (under.length) {
        spin = 'top'; under.forEach(function (p) { p.r2 = 'hood'; }); hood = under;
        o.text = 'Plate under the flywheel – the wheel rolls over the ball (topspin)'; o.conf = 'medium'; o.why = 'a flat plate right below the flywheel';
      } else { o.text = 'No hood found'; o.why = 'nothing wrapped over or under the flywheel – name the part “hood” if there is one'; }
      if (spin && window.BB_SPIN) { setx.spin = spin; sets.push({ hood: 'Ball spin: backspin (hood)', dual: 'Ball spin: two wheels', top: 'Ball spin: topspin' }[spin]); }
      if (ang && (named || o.conf !== 'low')) { setx.fwAng = ang; sets.push('Launch angle ' + ang + '°'); }
      extra.push(Object.assign({ role: 'hood', label: 'Hood' }, o));
    })();

    /* --- what each servo and motor does --- */
    var groups = [
      ['turret', 'turret', 'turns the turret'], ['hood', 'hood', 'moves the hood (changes the launch angle)'],
      ['kick', null, 'feeds elements into the flywheel (kicker / gate)'], ['bar', 'bar', 'moves the flower bar'],
      ['spindex', null, 'turns the spindexer'], ['intake', 'intake', null], ['transfer', 'transfer', null],
      ['claw', 'claw', 'opens / closes the claw'], ['lift', 'lift', 'moves the slides / hang'], ['fly', 'fly', 'feeds elements into the flywheel (gate)'],
      ['camera', 'camera', 'aims the camera']
    ];
    var gparts = {};
    groups.forEach(function (g) {
      if (g[0] === 'kick') gparts.kick = P.filter(function (p) { return p.kind === 'kicker'; });
      else if (g[0] === 'spindex') gparts.spindex = P.filter(function (p) { return p.kind === 'spindex' || (p.r2 === 'transfer' && p.cyl && upright(p.cyl.axis) && p.cyl.D > 4.2); });
      else gparts[g[0]] = byRole(g[1]);
    });
    var WORD = { turret: /turret|yaw|rotate|swivel/, hood: /hood|angle|pitch/, kick: /kick|gate|flick|push|stop|feed/, bar: /bar|flower|tip/, spindex: /spindex|index|carousel|drum/, intake: /intake|deploy|pivot|wrist/, transfer: /transfer|uptake|feed/, claw: /claw|grip/, lift: /slide|lift|hang|climb/, camera: /cam/ };
    function job(p, isServo) {
      var n = (p.name || '').toLowerCase();
      for (var k in WORD) if (WORD[k].test(n) && (k !== 'camera' || isServo)) return { g: k, named: true };
      if (!isServo && drive.length && p.c[2] < 5 && grpDist(p, drive) < 2.5) return { g: 'drive' };
      var best = null, bd = isServo ? 3.6 : 4.5;
      groups.forEach(function (g) {
        if (!isServo && (g[0] === 'claw' || g[0] === 'camera' || g[0] === 'hood' || g[0] === 'kick' || g[0] === 'bar')) return;
        var ps = gparts[g[0]]; if (!ps || !ps.length) return;
        var d = grpDist(p, ps); if (d < bd - 1e-6) { bd = d; best = g[0]; }
      });
      if (!isServo) { var dd = grpDist(p, drive); if (drive.length && dd < Math.min(bd, 3.2) && p.c[2] < 5) return { g: 'drive' }; }
      return best ? { g: best } : null;
    }
    function rollerEnd(p, ps) {
      return ps.some(function (q) {
        if (!q.cyl || !horiz(q.cyl.axis)) return false;
        var ax = q.cyl.axis, d = [p.c[0] - q.c[0], p.c[1] - q.c[1], p.c[2] - q.c[2]];
        var along = d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2];
        var off = Math.hypot(d[0] - along * ax[0], d[1] - along * ax[1], d[2] - along * ax[2]);
        return off < 1.3 && Math.abs(along) > q.cyl.len / 2 - 1 && Math.abs(along) < q.cyl.len / 2 + 2.5;
      });
    }
    var servos = byRole('servo'), motors = byRole('motor');
    var servoJobs = {}, servoLines = [];
    servos.forEach(function (s) {
      var j = job(s, true), txt;
      if (!j) txt = 'job unknown';
      else if (j.g === 'intake') txt = rollerEnd(s, gparts.intake) ? 'spins the intake rollers (continuous rotation)' : 'raises / lowers the intake';
      else if (j.g === 'transfer') txt = rollerEnd(s, gparts.transfer) ? 'drives the transfer wheels (continuous rotation)' : 'moves the transfer';
      else txt = groups.find(function (g) { return g[0] === j.g; })[2];
      s.job = txt; s.jobNamed = j && j.named;
      servoJobs[txt] = (servoJobs[txt] || 0) + 1;
    });
    (function () {
      var o = { conf: 'low', text: '', why: '' };
      if (!servos.length) { o.text = 'No servos found'; o.why = 'no part named servo / Axon, and nothing servo-sized (about 40 × 20 × 37 mm)'; }
      else {
        var keys = Object.keys(servoJobs).sort(function (a, b) { return (a === 'job unknown') - (b === 'job unknown') || servoJobs[b] - servoJobs[a]; });
        o.text = plural(servos.length, 'servo') + ': ' + keys.map(function (k) { return (servoJobs[k] > 1 ? servoJobs[k] + ' – ' : '') + k; }).join('; ');
        var nNamed = servos.filter(function (s) { return !s.geo; }).length;
        o.conf = conf(nNamed === servos.length && servos.every(function (s) { return s.jobNamed || s.job !== 'job unknown'; }), nNamed > 0 || servos.length <= 6);
        o.why = (nNamed ? nNamed + ' by name' : '') + (nNamed && nNamed < servos.length ? ', ' : '') + (nNamed < servos.length ? (servos.length - nNamed) + ' by size' : '') + '; each job comes from the mechanism the servo sits next to';
        if (servos.some(function (s) { return /hood/.test(s.job); })) { setx.fwAdj = true; sets.push('Hood angle adjusts (servo)'); }
        else if (hood.length) setx.fwAdj = false;
      }
      extra.push(Object.assign({ role: 'servo', label: 'Servos', list: servos.map(function (s) { return { name: s.name || 'servo-sized part', job: s.job, at: where(s.c, L, W) }; }) }, o));
    })();
    (function () {
      var o = { conf: 'low', text: '', why: '' };
      var jobs = {};
      motors.forEach(function (m) {
        var j = job(m, false);
        var t = !j ? 'other' : { drive: 'drive', fly: 'flywheel', intake: 'intake', transfer: 'transfer', turret: 'turret', lift: 'slides / hang', spindex: 'spindexer', kick: 'transfer' }[j.g] || 'other';
        m.job = t; jobs[t] = (jobs[t] || 0) + 1;
      });
      if (!motors.length) { o.text = 'No motors found'; o.why = 'no part named motor / Yellow Jacket, and no long thin cylinders'; }
      else {
        o.text = plural(motors.length, 'motor') + ': ' + Object.keys(jobs).map(function (k) { return jobs[k] + ' ' + k; }).join(', ');
        var named = motors.filter(function (m) { return m.nm === 'motor'; }).length;
        o.conf = conf(named === motors.length, true);
        o.why = (named ? 'part names' : 'long thin cylinders (gearbox + motor)') + '; each job comes from what the motor sits next to';
        if (motors.length > 8) o.why += ' – more than 8 motors is over the FTC limit (R501), check for look-alike parts';
      }
      extra.push(Object.assign({ role: 'motor', label: 'Motors' }, o));
    })();

    /* --- camera --- */
    (function () {
      if (builtIn.camera) return;
      var cams = byRole('camera');
      if (!cams.length) return;
      var c = cams.slice().sort(function (a, b) { return b.c[2] - a.c[2]; })[0];
      var nm = (c.name || '').toLowerCase();
      var kind = /limelight|ll ?3|ll ?4/.test(nm) ? 'limelight' : /c920/.test(nm) ? 'c920' : /c270/.test(nm) ? 'c270' : c.geo ? 'limelight' : null;
      var o = {
        text: (kind === 'limelight' ? 'Limelight' : kind ? 'Logitech ' + kind.toUpperCase() + ' webcam' : 'Camera') + ' – ' + where(c.c, L, W) + ', ' + inch(c.c[2]) + ' up, ' + inch(c.c[0]) + ' from the center' + (cams.length > 1 ? ' (+' + (cams.length - 1) + ' more)' : ''),
        conf: conf(!c.geo, true), why: c.geo ? 'a box the size of a Limelight 3 / 3A' : 'part name “' + c.name + '”'
      };
      if (c.c[2] < 7 && intakeNear(c)) o.text += ' – low and next to the intake, maybe for finding game elements';
      if (det.camera) { // the simulator's own camera row: fill it in so its own "Use these" sets the camera
        Object.assign(det.camera, { kind: kind, h: +c.c[2].toFixed(1), fwd: +c.c[0].toFixed(1), text: o.text, conf: o.conf, why: o.why });
        return;
      }
      if (kind) { setx.tagCam = kind; sets.push('AprilTag camera: ' + { limelight: 'Limelight 3A', c920: 'C920', c270: 'C270' }[kind]); }
      rcfgx.camH = +c.c[2].toFixed(1); rcfgx.camFwd = +c.c[0].toFixed(1); sets.push('Camera ' + inch(c.c[2]) + ' up');
      extra.push(Object.assign({ role: 'camera', label: 'Camera' }, o));
    })();
    function intakeNear(p) { return intake.length && grpDist(p, intake) < 4; }

    /* --- odometry, flower bar, slides, claw, sensors, electronics --- */
    var odo = byRole('odo');
    if (odo.length && !builtIn.odo) extra.push({ role: 'odo', label: 'Odometry', text: plural(odo.filter(function (p) { return p.cyl; }).length || odo.length, 'pod') + (odo.some(function (p) { return /pinpoint/i.test(p.name); }) ? ' + goBILDA Pinpoint' : '') + ' – ' + odo.filter(function (p) { return p.cyl; }).map(function (p) { return where(p.c, L, W); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', '), conf: conf(odo.some(function (p) { return p.nm === 'odo'; }), true), why: odo.some(function (p) { return p.nm === 'odo'; }) ? 'part names' : 'small wheels touching the floor inside the frame' });
    [['bar', 'Flower bar', 'a flower bar'], ['lift', 'Slides / hang', 'slides or a hang mechanism'], ['claw', 'Claw / arm', 'a claw or wrist'], ['sensor', 'Sensors', 'sensors'], ['elec', 'Electronics', 'electronics']].forEach(function (a) {
      var ps = byRole(a[0]); if (!ps.length) return;
      var names = ps.map(function (p) { return p.name; }).filter(Boolean).filter(function (v, i, arr) { return arr.indexOf(v) === i; });
      extra.push({ role: a[0], label: a[1], text: ps.length + ' part' + (ps.length > 1 ? 's' : '') + ': ' + names.slice(0, 4).join(', ') + (names.length > 4 ? '…' : '') + ' (' + where(ctr(ps), L, W) + ')', conf: 'high', why: 'part names' });
    });

    // outlines for the previews
    var me = function (p) { return { lo: p.lo, hi: p.hi, role: p.r2 }; };
    P.forEach(function (p) { if (p.r2 && !p.role && ['servo', 'motor', 'camera', 'odo', 'hood', 'bar', 'lift', 'claw', 'sensor', 'elec'].indexOf(p.r2) >= 0) boxes.push(me(p)); });
    P.forEach(function (p) { if (p.role === 'motor') boxes.push(me(p)); });
    det.boxes = (det.boxes || []).concat(boxes);
    det.extra = extra;
    det.extraSets = sets;
    det.setx = setx;
    det.rcfgx = rcfgx;
    det.servoList = servos.map(function (s) { return { name: s.name, job: s.job, c: s.c }; });
    if (!window.BB_CADDEBUG) delete det._parts; // keep memory small
    return det;
  };

  /* ---------- UI: move the CAD panel into the code box, add 2-D / 3-D tabs ---------- */
  var openSet = {}, modeSet = {};
  var css = document.createElement('style');
  css.textContent = [
    'details.cadincode{margin-top:8px;border:1px solid var(--line,#D3DBE8);border-radius:8px;background:var(--panel2,#F4F6FA)}',
    'details.cadincode>summary{padding:8px 10px;font-weight:700;cursor:pointer}',
    'details.cadincode .cadbox [hidden]{display:none!important}',
    'details.cadincode .cadbox>p.hint{font-size:12.5px;line-height:1.4}',
    'details.cadincode .cadfile{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}',
    '.cadpick{font-weight:700;width:100%}',
    '.cadtabs{display:flex;gap:4px}.cadtabs button{flex:1;padding:4px 8px;font-size:13px}.cadtabs button[aria-pressed=true]{background:#F2B630;color:#13213A;border-color:#F2B630}',
    '.cad3{position:relative;width:100%;max-width:320px;aspect-ratio:320/220;border-radius:6px;overflow:hidden;background:#0E1A30;touch-action:none;cursor:grab}',
    '.cad3 canvas{width:100%!important;height:100%!important;display:block}',
    '.cad3 .c3msg{position:absolute;inset:0;display:grid;place-items:center;color:#C9D3E6;font-size:13px;text-align:center;padding:10px}',
    '.cadview [hidden],.cadview[hidden]{display:none!important}',
    '.cad3bar{display:flex;flex-wrap:wrap;gap:4px}.cad3bar button{padding:2px 8px;font-size:12px}',
    '.cadleg{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:11.5px}.cadleg span{display:inline-flex;align-items:center;gap:4px}.cadleg i{width:9px;height:9px;border-radius:2px;display:inline-block}',
    '.caddet .cdlist{margin:2px 0 0 0;padding-left:16px;font-size:12px}'
  ].join('');
  document.head.appendChild(css);

  function three(cb) {
    if (window.THREE) return cb();
    var s = document.querySelector('script[data-cad3]');
    if (!s) { s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'; s.setAttribute('data-cad3', '1'); document.head.appendChild(s); }
    s.addEventListener('load', function () { cb(); });
    s.addEventListener('error', function () { cb(new Error('load')); });
  }

  function legend(det) {
    if (!det || !det.boxes) return '';
    var n = {};
    det.boxes.forEach(function (b) { n[b.role] = (n[b.role] || 0) + 1; });
    return Object.keys(n).filter(function (r) { return COL[r]; }).map(function (r) { return '<span><i style="background:' + COL[r] + '"></i>' + (ROLE_NAME[r] || r) + (n[r] > 1 && r !== 'drive' ? ' ×' + n[r] : '') + '</span>'; }).join('');
  }

  function viewer(api, root, y) {
    var box = root.querySelector('.cadbox[data-i="' + y + '"]');
    if (!box || box.querySelector('.cadview')) return;
    var prev = box.querySelector('.cadprev');
    var wrap = document.createElement('div');
    wrap.className = 'cadview'; wrap.style.cssText = 'display:grid;gap:6px';
    wrap.innerHTML = '<div class="cadtabs" role="group" aria-label="CAD view"><button type="button" class="btn" data-m="2d">2-D (top + side)</button><button type="button" class="btn" data-m="3d">3-D</button></div>' +
      '<div class="cad3" hidden><div class="c3msg">Loading 3-D…</div></div>' +
      '<div class="cad3bar" hidden><button type="button" class="btn" data-v="iso">Angle</button><button type="button" class="btn" data-v="top">Top</button><button type="button" class="btn" data-v="side">Side</button><button type="button" class="btn" data-v="front">Front</button><label style="font-size:12px;display:inline-flex;gap:4px;align-items:center;margin-left:auto"><input type="checkbox" class="c3box" checked> Outlines</label></div>' +
      '<div class="cadleg"></div>';
    prev.parentNode.insertBefore(wrap, prev);
    wrap.insertBefore(prev, wrap.querySelector('.cad3'));
    var v3 = wrap.querySelector('.cad3'), bar = wrap.querySelector('.cad3bar'), leg = wrap.querySelector('.cadleg');
    var st = { ver: -1, ren: null, scene: null, cam: null, grp: null, outl: null, th: 0.7, ph: 0.95, dist: 40, tgt: [0, 6, 0], dirty: true };
    var mode = function () { return modeSet[y] || '2d'; };
    function sync() {
      var m = api.models[y];
      wrap.hidden = !m;
      wrap.querySelectorAll('[data-m]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.m === mode())); });
      var is3 = mode() === '3d' && !!m;
      v3.hidden = !is3; bar.hidden = !is3;
      prev.style.display = is3 ? 'none' : '';
      leg.innerHTML = m ? legend(m.det) : '';
      if (is3 && st.ver !== api.ver[y]) build();
    }
    function build() {
      st.ver = api.ver[y];
      three(function (err) {
        if (err || !window.THREE) { v3.querySelector('.c3msg').textContent = 'The 3-D library could not load – check the internet connection.'; return; }
        var T = window.THREE, m = api.models[y];
        if (!m) return;
        if (!st.ren) {
          st.ren = new T.WebGLRenderer({ antialias: true, alpha: false });
          st.ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
          st.ren.setClearColor(0x0E1A30);
          v3.appendChild(st.ren.domElement);
          st.cam = new T.PerspectiveCamera(40, 320 / 220, 0.5, 500);
          drag();
        }
        var msg = v3.querySelector('.c3msg'); if (msg) msg.remove();
        st.scene = new T.Scene();
        st.scene.add(new T.HemisphereLight(0xffffff, 0x334466, 0.9));
        var dl = new T.DirectionalLight(0xffffff, 0.7); dl.position.set(20, 40, 25); st.scene.add(dl);
        var grid = new T.GridHelper(36, 12, 0x4A5A7A, 0x26324A); st.scene.add(grid);
        // 18 in. starting cube
        var cube = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(18, 18, 18)), new T.LineBasicMaterial({ color: 0x4A5A7A, transparent: true, opacity: 0.6 }));
        cube.position.y = 9; st.scene.add(cube);
        var mesh = api.mesh3(y);
        if (mesh) { mesh.material = mesh.material.clone(); mesh.material.transparent = true; mesh.material.opacity = 0.78; st.scene.add(mesh); }
        // front arrow
        var arr = new T.ArrowHelper(new T.Vector3(1, 0, 0), new T.Vector3(m.size.L / 2 + 0.5, 0.2, 0), 4, 0xF2B630, 1.2, 0.8); st.scene.add(arr);
        st.outl = new T.Group();
        ((m.det && m.det.boxes) || []).forEach(function (b) {
          var c = COL[b.role]; if (!c) return;
          var sx = Math.max(0.15, b.hi[0] - b.lo[0]), sy = Math.max(0.15, b.hi[2] - b.lo[2]), sz = Math.max(0.15, b.hi[1] - b.lo[1]);
          var e = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(sx, sy, sz)), new T.LineBasicMaterial({ color: new T.Color(c) }));
          e.position.set((b.hi[0] + b.lo[0]) / 2, (b.hi[2] + b.lo[2]) / 2, -(b.hi[1] + b.lo[1]) / 2);
          st.outl.add(e);
        });
        st.outl.visible = wrap.querySelector('.c3box').checked;
        st.scene.add(st.outl);
        st.tgt = [0, m.size.H / 2, 0];
        st.dist = Math.max(m.size.L, m.size.W, m.size.H) * 2.3 + 6;
        draw();
      });
    }
    function draw() {
      if (!st.ren || !st.scene || !v3.isConnected || v3.hidden) return;
      var w = v3.clientWidth || 320, h = v3.clientHeight || 220;
      st.ren.setSize(w, h, false); st.cam.aspect = w / h; st.cam.updateProjectionMatrix();
      var t = st.tgt;
      st.cam.position.set(t[0] + st.dist * Math.sin(st.ph) * Math.cos(st.th), t[1] + st.dist * Math.cos(st.ph), t[2] + st.dist * Math.sin(st.ph) * Math.sin(st.th));
      st.cam.lookAt(t[0], t[1], t[2]);
      st.ren.render(st.scene, st.cam);
    }
    function drag() {
      var el = st.ren.domElement, down = null;
      el.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY, st.th, st.ph]; el.setPointerCapture(e.pointerId); v3.style.cursor = 'grabbing'; });
      el.addEventListener('pointermove', function (e) { if (!down) return; st.th = down[2] + (e.clientX - down[0]) * 0.01; st.ph = Math.max(0.05, Math.min(Math.PI - 0.05, down[3] - (e.clientY - down[1]) * 0.01)); draw(); });
      el.addEventListener('pointerup', function () { down = null; v3.style.cursor = ''; });
      el.addEventListener('wheel', function (e) { e.preventDefault(); st.dist = Math.max(8, Math.min(200, st.dist * (e.deltaY > 0 ? 1.1 : 0.9))); draw(); }, { passive: false });
    }
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]');
      if (b) { modeSet[y] = b.dataset.m; sync(); setTimeout(draw, 0); return; }
      var v = e.target.closest('[data-v]');
      if (v) { var p = { iso: [0.7, 0.95], top: [Math.PI / 2, 0.06], side: [Math.PI / 2, Math.PI / 2], front: [0, Math.PI / 2] }[v.dataset.v]; st.th = p[0]; st.ph = p[1]; draw(); }
    });
    wrap.querySelector('.c3box').addEventListener('change', function (e) { if (st.outl) st.outl.visible = e.target.checked; draw(); });
    var tick = setInterval(function () {
      if (!wrap.isConnected) { clearInterval(tick); if (st.ren) st.ren.dispose(); return; }
      sync();
      if (mode() === '3d') draw();
    }, 400);
    sync();
  }

  function relocate(root, y) {
    var det = root.querySelector('details[data-k="cad' + y + '"]');
    var up = root.querySelector('[data-a="up"]');
    if (!det) return;
    if (up) {
      var row = up.closest('.slot-row') || up.parentElement, anchor = row, nx = row.nextElementSibling;
      while (nx && nx.querySelector && nx.querySelector('button') && /Translate|translate/.test(nx.textContent) && nx.tagName !== 'DETAILS') { anchor = nx; nx = nx.nextElementSibling; }
      anchor.parentNode.insertBefore(det, anchor.nextSibling);
    }
    det.classList.add('cadincode');
    var sum = det.querySelector('summary');
    if (sum) sum.innerHTML = 'Your robot’s CAD model <span class="hint" style="font-weight:400">(beta)</span>';
    if (openSet[y] !== false) det.open = true;
    det.addEventListener('toggle', function () { openSet[y] = det.open; });
    var box = det.querySelector('.cadbox'), inp = det.querySelector('.cadfile');
    if (box && inp && !box.querySelector('.cadpick')) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn cadpick'; b.textContent = 'Upload CAD file';
      b.addEventListener('click', function () { inp.click(); });
      inp.tabIndex = -1;
      var p = box.querySelector('p.hint');
      if (p) { p.innerHTML = '<b>STL, OBJ, GLB or 3MF</b> from Onshape or Fusion (STEP: export as STL or GLB first). It stays in this browser – never uploaded. The simulator finds the drivetrain, intake, transfer, shooter, hood, turret, servos, motors and camera and shows them in 2-D and 3-D. Name your parts (“Flywheel”, “Hood servo”, “Limelight”…) for the best results.'; p.parentNode.insertBefore(b, p); }
      else inp.parentNode.insertBefore(b, inp);
    }
  }

  function wrap(api) {
    if (!api || api.__plus || !api.on) return;
    api.__plus = true;
    var mount = api.mount;
    api.mount = function (root, y) {
      try { relocate(root, y); } catch (e) { console.warn('cad-plus relocate', e); }
      var r = mount.apply(this, arguments);
      try { viewer(api, root, y); } catch (e) { console.warn('cad-plus viewer', e); }
      return r;
    };
  }
  var _api = null;
  Object.defineProperty(window, 'BB_CADAPI', { configurable: true, get: function () { return _api; }, set: function (v) { _api = v; wrap(v); } });

  /* the detail rows inside "What your CAD shows" */
  window.BB_CADROWS = function (row, det) {
    return (det.extra || []).map(function (x) {
      var h = row(x.role, x.label, x);
      if (x.list && x.list.length > 1) h += '<ul class="cdlist">' + x.list.map(function (s) { return '<li>' + String(s.name).replace(/[<&>]/g, '') + ' (' + s.at + ') – ' + s.job + '</li>'; }).join('') + '</ul>';
      return h;
    }).join('');
  };
})();
