// Cozaint "Build Your Solution" PDF: the build-out drawing (page 1) and the glossary (last pages).
// The drawing is redrawn from each customer's own calculator numbers with jsPDF shapes.
// report.js calls COZAINT_SOLUTION.drawing(...) and COZAINT_SOLUTION.glossary(...).
//
// BUILD RULES (Omar, 2026-12-10). Change the SETTINGS below; nothing else needs editing.
//   - No separate disk enclosure: the Tier-1 hard drives sit inside the Tier-1 server(s).
//   - Tier-1 holds disk_tier_fraction (10%) of the video, on tierDriveTb drives in RAID 6 groups of up to
//     raidGroup drives (2 per group protect the video). Full groups of 12; the last (or only) group is only as
//     big as needed, never under raidMinGroup drives (Jay, 2026-12-11: very small systems use a smaller group).
//   - Tier-1 servers: fill the largest size (4U, 24 bays); the last server is the smallest size that
//     holds the drives left over. Each Tier-1 server has its own hardware RAID controller card.
//   - One SAS adapter card (HBA) in server 1; its SAS cables go only to the tape drives, one per drive.
//   - Tape drives are half-height (Jay, 2026-12-11). LTO-10 is the one full-height exception (Omar, 2026-12-11).
//   - Library: the smallest Qualstar library that holds the cartridges and drives. The Q24 is the smallest
//     (LTO-8/LTO-9 only, single unit; no Q8, Jay 2026-12-11), then Q40 or Q80, whichever takes less rack space (Q40 on a tie).
//     More than one library only when one full-size library is not enough.
//   - Names: only Qualstar, Cozaint and MARCIA are named. Every other part is described generically,
//     and its picture is a reference picture only.
(function () {
  var SETTINGS = {
    tierDriveTb: 12,            // hard drive size in the Tier-1 servers (TB)
    raidGroup: 12, raidData: 10, // RAID 6: full groups of 12 drives, 10 hold video + 2 protection
    raidMinGroup: 4,             // smallest RAID 6 group (2 video + 2 protection), used for the last group only
    serverSizes: [               // Tier-1 server sizes, smallest first (u = rack units)
      { u: 2, bays: 12, cols: 4, rows: 3 },
      { u: 3, bays: 16, cols: 4, rows: 4 },
      { u: 4, bays: 24, cols: 6, rows: 4 }
    ],
    lto89DriveHeight: 'half',    // LTO-8 and LTO-9 drives: 'half' or 'full'. LTO-10 is always 'full' (the one exception).
    hbaConnectors: 2,            // outside SAS connectors per SAS adapter card (one tape drive per connector)
    glossaryDrive: 'LTO-9'       // the tape drive shown in the glossary
  };

  // Qualstar libraries (qualstar.com/products, checked 2026-12-10). hh/fh = half-/full-height drives per module.
  // gens = cartridge sizes (TB) the library takes: 12 LTO-8, 18 LTO-9, 30/40 LTO-10.
  var LIBRARIES = {
    Q24: { u: 2, slots: 24, hh: 2, fh: 0, maxModules: 1,  gens: [12, 18] },
    Q40: { u: 3, slots: 40, hh: 3, fh: 1, maxModules: 16, gens: [12, 18, 30, 40] },
    Q80: { u: 6, slots: 80, hh: 6, fh: 3, maxModules: 7,  gens: [12, 18, 30, 40] }
  };
  var LIBRARY_ORDER = ['Q24', 'Q40', 'Q80'];
  // Qualstar photos for the glossary (from Omar, 2026-12-10).
  var LIB_PHOTO = { Q24: 'photo-q24-library', Q40: 'photo-q40-base-module', Q80: 'photo-q80-base-module' };
  var MAX_MODULES_SHOWN = 6, MAX_SERVERS_SHOWN = 3;

  // Glossary pictures in assets/solution/ (photo-*.jpg, drawing-*.png). Reference photos of the
  // Tier-1 server sizes and of the LTO-9 drive are added here when they arrive; until then the
  // glossary draws them.
  var IMAGES = ['photo-lto-drive', 'photo-ref-server-2u12', 'photo-ref-server-3u16', 'photo-ref-server-4u24', 'photo-q24-library', 'photo-q80-base-module',
    'drawing-marcia-software', 'photo-sas-adapter', 'photo-sas-cable', 'photo-hard-drive', 'drawing-disk-tier',
    'drawing-tape-library', 'photo-q40-base-module', 'drawing-expansion-module', 'photo-lto-cartridge',
    'drawing-cartridge-slot', 'drawing-rack-unit', 'photo-ethernet-cable', 'drawing-vms'];

  // Colors (match the approved drawing)
  var C = {
    page: [245, 243, 238], forest: [15, 46, 36], grey: [91, 102, 96], green: [61, 214, 140], greenDark: [0, 138, 94],
    rack: [58, 63, 68], rackIn: [30, 34, 38], box: [42, 47, 51], boxLine: [72, 79, 85], part: [52, 58, 63], dim: [27, 31, 34],
    label: [150, 160, 166], white: [255, 255, 255], blue: [47, 122, 217], blueFill: [31, 78, 122], blueLight: [232, 240, 251],
    orange: [232, 112, 58], purple: [138, 79, 216], card: [18, 66, 46], circle: [220, 243, 230], bay: [124, 135, 144],
    lib: [22, 50, 84], libPart: [30, 64, 104], libDim: [16, 36, 60],           // one shared color for the whole LTO library
    raid: [20, 72, 80], raidLine: [40, 170, 180]                              // hardware RAID controller card
  };

  function genName(tb) { return tb === 12 ? 'LTO-8' : tb === 18 ? 'LTO-9' : 'LTO-10'; }
  function genLong(gen) { return 'Linear Tape-Open, generation ' + gen.split('-')[1]; }
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function plural(n, one, many) { return n === 1 ? one : (many || one + 's'); }

  // ---------- Tier-1 servers: hold disk_tier_fraction of the video in RAID 6 groups ----------
  function tierServers(tierTb) {
    var G = SETTINGS.raidGroup, par = G - SETTINGS.raidData;
    var dataNeed = Math.max(1, Math.ceil(tierTb / SETTINGS.tierDriveTb - 1e-9));   // drives that hold video
    var full = Math.floor(dataNeed / SETTINGS.raidData), rest = dataNeed - full * SETTINGS.raidData;
    var lastGroup = rest > 0 ? Math.max(SETTINGS.raidMinGroup, rest + par) : 0;
    var groups = full + (lastGroup ? 1 : 0), total = full * G + lastGroup;
    var dataDrives = total - groups * par;
    var sizes = SETTINGS.serverSizes.slice().sort(function (a, b) { return a.bays - b.bays; });
    var largest = sizes[sizes.length - 1], list = [], left = total;
    while (left > largest.bays) { list.push({ s: largest, drives: largest.bays }); left -= largest.bays; }
    var fit = sizes.filter(function (s) { return s.bays >= left; })[0];
    list.push({ s: fit, drives: left });
    return { list: list, drives: total, groups: groups, lastGroup: lastGroup || G, usableTb: dataDrives * SETTINGS.tierDriveTb };
  }

  // ---------- Library: smallest Qualstar library that holds the cartridges and drives ----------
  function pickLibrary(cart, drives, ltoTb, full) {
    var best = null;
    LIBRARY_ORDER.forEach(function (k) {
      var L = LIBRARIES[k];
      if (L.gens.indexOf(ltoTb) < 0) return;
      var per = full ? L.fh : L.hh;
      if (!per) return;
      var need = Math.max(1, Math.ceil(cart / L.slots), Math.ceil(drives / per));
      var libs = Math.ceil(need / L.maxModules);
      if (L.maxModules === 1 && libs > 1) return;
      var mpl = Math.ceil(need / libs), modules = mpl * libs, u = modules * L.u;
      if (!best || u < best.u) best = { key: k, L: L, per: per, modules: modules, libs: libs, mpl: mpl, u: u };
    });
    return best;
  }

  // ---------- The equipment list: used by the drawing AND by the pricing (tco.js), so they always match ----------
  function size(cartridges, drives, ltoTb, tierTb) {
    var gen = genName(Number(ltoTb)), full = gen === 'LTO-10' || SETTINGS.lto89DriveHeight === 'full';
    drives = Math.max(1, drives || 1);
    var lib = pickLibrary(Math.max(0, cartridges || 0), drives, Number(ltoTb), full);
    var tier = tierServers(tierTb);
    return { gen: gen, full: full, drives: drives, lib: lib, tier: tier, hbas: Math.max(1, Math.ceil(drives / SETTINGS.hbaConnectors)) };
  }

  // ---------- Everything the drawing and glossary need, from the customer's numbers ----------
  function system(T) {
    var last = T.last, r = last.r, calc = last.calc, s = r.system || {};
    var p = T.prices(), frac = p.tape_system.disk_tier_fraction;
    var cartridges = Math.max(0, r.cartridges || 0);
    var tierTb = s.tierTb || r.tb * frac;
    var z = size(cartridges, s.tapeDrives || calc.tapeDrives || 1, calc.ltoCapacity, tierTb);
    var gen = z.gen, full = z.full, drives = z.drives, lib = z.lib, tier = z.tier;
    var writeDrives = Math.min(drives, calc.writeDrives || Math.max(1, drives - 1));
    // Drives: spread evenly over the libraries, filling each library from its base module down
    var driveMod = [];
    for (var k = 0; k < drives; k++) {
      var Lb = k % lib.libs, j = Math.floor(k / lib.libs);
      driveMod.push(Lb * lib.mpl + Math.min(lib.mpl - 1, Math.floor(j / lib.per)));
    }
    var cartPerLib = Math.ceil(cartridges / lib.libs);
    var serverU = tier.list.reduce(function (a, x) { return a + x.s.u; }, 0);
    return {
      cameras: parseInt((document.getElementById('calcCameras') || {}).value, 10) || 0,
      years: r.years, retention: calc.retentionDays, tb: r.tb, ltoTb: calc.ltoCapacity, gen: gen, full: full,
      cartridges: cartridges, cartPerLib: cartPerLib, lib: lib, slots: lib.modules * lib.L.slots,
      drives: drives, writeDrives: writeDrives, driveMod: driveMod, hbas: z.hbas,
      tier: tier, servers: tier.list.length, tierTb: tierTb, tierPct: Math.round(frac * 100), tierDays: Math.round(calc.retentionDays * frac),
      hddTb: SETTINGS.tierDriveTb, tapeLife: T.tapeLife ? T.tapeLife() : 30,
      rackU: serverU + lib.u
    };
  }
  function retentionText(days) {
    if (days % 365 === 0) { var y = days / 365; return y + plural(y, ' year'); }
    return num(days) + plural(days, ' day');
  }
  function serverMix(tier) {
    var counts = {};
    tier.list.forEach(function (x) { var key = x.s.u + 'U with ' + x.s.bays + ' drive bays'; counts[key] = (counts[key] || 0) + 1; });
    return Object.keys(counts).map(function (k) { return counts[k] + ' × ' + k; }).join(' and ');
  }

  // ---------- Page 1: build-out drawing (landscape letter) ----------
  function drawing(doc, T, logo, clean) {
    var d = system(T), L = d.lib.L, libName = 'Qualstar ' + d.lib.key, single = L.maxModules === 1;
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    function fill(c) { doc.setFillColor(c[0], c[1], c[2]); }
    function stroke(c) { doc.setDrawColor(c[0], c[1], c[2]); }
    function color(c) { doc.setTextColor(c[0], c[1], c[2]); }
    function font(style, size) { doc.setFont('helvetica', style); doc.setFontSize(size); }
    function t(str, x, y, opt) { doc.text(clean(str), x, y, opt || {}); }
    function box(x, y, w, h, f, s, r) {
      if (f) fill(f); if (s) stroke(s);
      var mode = f && s ? 'FD' : f ? 'F' : 'S';
      if (r) doc.roundedRect(x, y, w, h, r, r, mode); else doc.rect(x, y, w, h, mode);
    }
    function socket(x, y, ring) { doc.setLineWidth(0.9); box(x - 2.6, y - 2.6, 5.2, 5.2, [10, 12, 14], ring, 0.8); doc.setLineWidth(0.3); }
    function path(pts, c, w) {
      stroke(c); doc.setLineWidth(w || 1.6);
      for (var i = 1; i < pts.length; i++) doc.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      doc.setLineWidth(0.3);
    }
    function arrowUp(x, y, c) { fill(c); doc.triangle(x - 3, y + 5, x + 3, y + 5, x, y, 'F'); }
    function circleNum(n, cx, cy) {
      doc.setLineWidth(0.9); fill(C.circle); stroke(C.greenDark); doc.circle(cx, cy, 7, 'FD'); doc.setLineWidth(0.3);
      font('bold', 7.5); color(C.forest); t(String(n), cx, cy + 2.6, { align: 'center' });
    }
    // Text lines stacked in a box of height h, sized to fit
    function stack(lines, x, yy, h, maxSize) {
      var lh = Math.min(maxSize * 1.25, (h - 6) / lines.length), size = Math.min(maxSize, lh / 1.2);
      var y0 = yy + h / 2 - (lines.length * lh) / 2 + lh * 0.78;
      lines.forEach(function (ln, i) { font('bold', size); color(ln[1] || C.white); t(ln[0], x, y0 + i * lh); });
    }

    // Background
    fill(C.page); doc.rect(0, 0, W, H, 'F');

    // Title
    if (logo) doc.addImage(logo.data, 'PNG', 36, 22, 78, 78 * logo.h / logo.w);
    font('bold', 18); color(C.forest); t('What your Cozaint MARCIA system looks like', 36, 66);
    font('normal', 8.5); color(C.grey);
    t(libName + ' tape library · Your system: ' + num(d.cameras) + ' cameras, video kept ' + retentionText(d.retention) + ', ' + num(d.tb) +
      ' TB (terabytes) · ' + d.rackU + 'U of rack space (U = rack unit, 1.75 inches)', 36, 80);

    // ---------- Items in the rack, top to bottom ----------
    var items = [];
    var srvShown = [];
    if (d.servers <= MAX_SERVERS_SHOWN) { for (var sv = 0; sv < d.servers; sv++) srvShown.push(sv); }
    else srvShown = [0, 1, 'band', d.servers - 1];
    srvShown.forEach(function (i) {
      if (i === 'band') { var hid = d.servers - 3; items.push({ type: 'band', u: 1, text: '+ ' + hid + ' more Tier-1 ' + plural(hid, 'server') + ' (same as above)' }); return; }
      var x = d.tier.list[i];
      items.push({ type: 'server', idx: i, u: x.s.u, size: x.s, drives: x.drives, call: 1 });
    });
    var callBase = 2, callExp = 3;
    var shown = [];
    if (d.lib.modules <= MAX_MODULES_SHOWN) { for (var m = 0; m < d.lib.modules; m++) shown.push(m); }
    else shown = [0, 1, 2, 'band', d.lib.modules - 1];
    shown.forEach(function (m) {
      if (m === 'band') {
        var hidden = d.lib.modules - 4;
        items.push({ type: 'band', lib: true, u: 1, text: '+ ' + hidden + ' more ' + plural(hidden, 'module') + (d.lib.libs > 1 ? ', in ' + d.lib.libs + ' libraries' : '') + ' (same as above)' });
        return;
      }
      var Lb = Math.floor(m / d.lib.mpl), lm = m % d.lib.mpl;
      var inLib = Math.max(0, Math.min(d.cartPerLib, d.cartridges - Lb * d.cartPerLib));
      var filled = Math.max(0, Math.min(L.slots, inLib - lm * L.slots));
      items.push({ type: 'module', m: m, lm: lm, u: L.u, call: lm === 0 ? callBase : callExp, filled: filled });
    });

    // ---------- Geometry ----------
    var rackTop = 150, rackW = 200, frontX = 56, backX = 284, padT = 12, padB = 16, gap = 3, maxBottom = 488;
    var sumU = items.reduce(function (a, it) { return a + it.u; }, 0);
    var unit = Math.min(22.5, (maxBottom - rackTop - padT - padB - gap * (items.length - 1)) / sumU);
    var y = rackTop + padT;
    items.forEach(function (it) { it.y = y; it.h = it.u * unit; y += it.h + gap; });
    var rackBottom = y - gap + padB;
    var ix = 10, iw = 180; // item inset and width inside a rack

    // Rack frames and labels
    font('bold', 9); color(C.forest);
    t('FRONT OF RACK', frontX + rackW / 2, rackTop - 8, { align: 'center', charSpace: 1.2 });
    t('BACK OF RACK', backX + rackW / 2, rackTop - 8, { align: 'center', charSpace: 1.2 });
    [frontX, backX].forEach(function (x) {
      box(x, rackTop, rackW, rackBottom - rackTop, C.rack, null, 3);
      box(x + 7, rackTop + 4, rackW - 14, rackBottom - rackTop - 8, C.rackIn);
      fill([120, 128, 134]);
      for (var yy = rackTop + 10; yy < rackBottom - 6; yy += 16) { doc.circle(x + 3.5, yy, 0.9, 'F'); doc.circle(x + rackW - 3.5, yy, 0.9, 'F'); }
    });

    // ---------- Front of rack ----------
    items.forEach(function (it) {
      var x = frontX + ix, w = iw, yy = it.y, h = it.h;
      if (it.call) { circleNum(it.call, frontX - 12, yy + h / 2); circleNum(it.call, backX - 12, yy + h / 2); }
      if (it.type === 'band') {
        var bf = it.lib ? C.libDim : C.dim, bs = it.lib ? C.blue : C.boxLine;
        box(x, yy, w, h, bf, bs, 2); box(backX + ix, yy, w, h, bf, bs, 2);
        font('bold', Math.min(6.5, h * 0.42)); color(C.label);
        t(it.text, x + w / 2, yy + h / 2 + 2, { align: 'center' });
        t(it.text, backX + ix + w / 2, yy + h / 2 + 2, { align: 'center' });
        return;
      }
      if (it.type === 'server') {
        box(x, yy, w, h, C.box, C.boxLine, 2);
        var sz = it.size, gw = 112, g2 = 1.4;
        var bw = (gw - (sz.cols - 1) * g2) / sz.cols, bh = (h - 8 - (sz.rows - 1) * g2) / sz.rows;
        for (var b = 0; b < sz.bays; b++) {
          var bx = x + 5 + (b % sz.cols) * (bw + g2), by = yy + 4 + Math.floor(b / sz.cols) * (bh + g2);
          if (b < it.drives) { box(bx, by, bw, bh, C.bay, [160, 170, 178], 0.5); fill(C.green); doc.circle(bx + bw - 2.5, by + bh / 2, 0.8, 'F'); }
          else box(bx, by, bw, bh, C.dim, [55, 61, 66], 0.5);
        }
        var lines = [[sz.u + 'U TIER-1'], ['SERVER ' + (it.idx + 1)], [it.drives + ' of ' + sz.bays + ' bays', C.green]];
        if (it.idx === 0) lines.push(['MARCIA software', C.green]);
        stack(lines, x + 121, yy, h, 7);
      } else if (it.type === 'module') {
        box(x, yy, w, h, C.lib, C.blue, 2);
        fill(C.blue); doc.rect(x, yy, 3, h, 'F');
        var cols = L.slots === 8 ? 8 : L.slots === 24 ? 12 : 20, rws = L.slots / cols;
        var sw = (112 - (cols - 1) * 1.1) / cols, rh = (h - 8 - (rws - 1) * 1.6) / rws;
        for (var s = 0; s < L.slots; s++) {
          var sx = x + 8 + (s % cols) * (sw + 1.1), sy = yy + 4 + Math.floor(s / cols) * (rh + 1.6);
          if (s < it.filled) box(sx, sy, sw, rh, C.green); else box(sx, sy, sw, rh, C.libDim, [40, 70, 104]);
        }
        var base = it.lm === 0;
        var ml = single ? [[d.lib.key + ' LIBRARY'], [L.u + 'U']] : [[base ? 'BASE' : 'EXPANSION'], ['MODULE · ' + L.u + 'U']];
        ml.push([it.filled + ' of ' + L.slots + ' slots', C.green]);
        if (base && h >= 40) ml.push(['QUALSTAR ' + d.lib.key, [170, 200, 240]]);
        stack(ml, x + 124, yy, h, 6.6);
      }
    });

    // LTO library bracket: all modules (base and expansion) share one color and one label
    var libItems = items.filter(function (it) { return it.type === 'module' || (it.type === 'band' && it.lib); });
    if (libItems.length) {
      var lt = libItems[0].y, lb = libItems[libItems.length - 1].y + libItems[libItems.length - 1].h, bxk = 30;
      path([[bxk + 5, lt], [bxk, lt], [bxk, lb], [bxk + 5, lb]], C.blue, 1.4);
      var lbl = d.lib.libs > 1 ? d.lib.libs + ' LTO LIBRARIES' : 'LTO LIBRARY';
      font('bold', 7); color(C.blue);
      var tw0 = doc.getTextWidth(lbl);
      if (lb - lt > tw0 + 4) doc.text(lbl, bxk - 3, (lt + lb) / 2 + tw0 / 2, { angle: 90 });
    }

    // ---------- Back of rack ----------
    var sasTargets = [], expSockets = {}, netSocket = null, ethSocket = null, srv1 = null;
    function partLabel(str, x, yy, size, c) { font('bold', size || 5.6); color(c || C.label); t(str, x, yy); }
    items.forEach(function (it) {
      var x = backX + ix, w = iw, yy = it.y, h = it.h;
      if (it.type === 'band') return;
      if (it.type === 'server') {
        box(x, yy, w, h, C.box, C.boxLine, 2);
        socket(x + 10, yy + h * 0.45, C.blue);
        if (it.idx === 0) netSocket = [x + 10, yy + h * 0.45];
        partLabel('NETWORK', x + 2, yy + h - 3, 3.3);
        box(x + 20, yy + 4, 21, h - 8, C.part, C.boxLine, 1.5); partLabel('POWER', x + 22.5, yy + h / 2 + 1.5, 4.4);
        box(x + 43, yy + 4, 21, h - 8, C.part, C.boxLine, 1.5); partLabel('POWER', x + 45.5, yy + h / 2 + 1.5, 4.4);
        // Hardware RAID controller card, one in every Tier-1 server
        doc.setLineWidth(0.6); box(x + 67, yy + 3, 50, h - 6, C.raid, C.raidLine, 1.5); doc.setLineWidth(0.3);
        stack([['HARDWARE RAID'], ['CONTROLLER']], x + 70, yy + 3, h - 6, 5.4);
        if (it.idx === 0) { srv1 = it; it.cardX = x + 120; it.cardY = yy + 3; it.cardH = h - 6; }
      } else if (it.type === 'module') {
        box(x, yy, w, h, C.lib, C.blue, 2);
        fill(C.blue); doc.rect(x, yy, 3, h, 'F');
        var m = it.m, base = it.lm === 0, lastInLib = it.lm === d.lib.mpl - 1 || m === d.lib.modules - 1;
        var rowsN = L.hh, rowH = (h - 8 - (rowsN - 1) * 1.5) / rowsN, span = d.full ? 2 : 1;
        var row = 0;
        for (var k = 0; k < d.drives; k++) {
          if (d.driveMod[k] !== m || row + span > rowsN) continue;
          var ry = yy + 4 + row * (rowH + 1.5), rh = rowH * span + 1.5 * (span - 1);
          doc.setLineWidth(0.6); box(x + 6, ry, 104, rh, C.blueFill, C.blue, 1.5); doc.setLineWidth(0.3);
          var dl = [[d.gen + ' DRIVE ' + (k + 1) + ' · ' + (k < d.writeDrives ? 'WRITES' : 'STANDBY')]];
          if (d.full) dl.push(['FULL-HEIGHT', [170, 200, 240]]);
          stack(dl, x + 10, ry, rh, 5.4);
          socket(x + 104, ry + rh / 2, C.orange);
          sasTargets.push({ x: x + 104, y: ry + rh / 2 });
          row += span;
        }
        for (; row < rowsN; row++) {
          var ey = yy + 4 + row * (rowH + 1.5);
          box(x + 6, ey, 104, rowH, C.libDim, [40, 70, 104], 1.5);
          font('bold', Math.min(5.2, rowH * 0.5)); color([110, 130, 155]); t('EMPTY DRIVE BAY', x + 10, ey + rowH / 2 + 2);
        }
        // middle column: control (base) / expansion connectors
        box(x + 114, yy + 4, 36, h - 8, C.libPart, C.blue, 1.5);
        if (base) {
          ethSocket = ethSocket || [x + 119, yy + h * 0.36];
          socket(x + 119, yy + h * 0.36, C.blue); partLabel('ETHERNET', x + 124, yy + h * 0.36 + 2, 4.4, C.white);
          if (h > 46) partLabel('CONTROL', x + 122, yy + h * 0.72, 4.8, C.white);
        } else {
          expSockets['up' + m] = [x + 119, yy + 11];
          socket(x + 119, yy + 11, C.purple); partLabel('EXPANSION', x + 124, yy + 13, 4.4, C.white);
        }
        if (!single && !lastInLib) {
          expSockets['down' + m] = [x + 119, yy + h - 11];
          socket(x + 119, yy + h - 11, C.purple); partLabel('EXPANSION', x + 124, yy + h - 9, 4.4, C.white);
        }
        // right column: power
        if (base && h > 30) {
          box(x + 153, yy + 4, 23, (h - 11) / 2, C.libPart, C.blue, 1.5); partLabel('POWER', x + 155.5, yy + 4 + (h - 11) / 4 + 2, 4.8);
          box(x + 153, yy + 7 + (h - 11) / 2, 23, (h - 11) / 2, C.libPart, C.blue, 1.5); partLabel('POWER', x + 155.5, yy + 7 + 3 * (h - 11) / 4 + 2, 4.8);
        } else {
          box(x + 153, yy + 4, 23, h - 8, C.libPart, C.blue, 1.5); partLabel('POWER', x + 155.5, yy + h / 2 + 2, 4.8);
        }
      }
    });

    // SAS adapter card (HBA) in server 1: one socket per tape drive cable drawn
    var nCables = sasTargets.length, sasSockets = [];
    doc.setLineWidth(0.6); box(srv1.cardX, srv1.cardY, 56, srv1.cardH, C.card, C.greenDark, 1.5); doc.setLineWidth(0.3);
    stack([[d.hbas > 1 ? d.hbas + ' SAS ADAPTER' : 'SAS ADAPTER'], [d.hbas > 1 ? 'CARDS (HBA)' : 'CARD (HBA)']], srv1.cardX + 3, srv1.cardY, srv1.cardH, 5.4);
    for (var c = 0; c < nCables; c++) {
      var syy = srv1.cardY + 4 + (srv1.cardH - 8) * (nCables === 1 ? 0.5 : c / (nCables - 1));
      sasSockets.push([srv1.cardX + 53, syy]);
    }

    // Purple library expansion links (within each library)
    var mods = items.filter(function (it) { return it.type === 'module'; });
    for (var q = 0; q < mods.length - 1; q++) {
      var a = expSockets['down' + mods[q].m], bUp = expSockets['up' + mods[q + 1].m];
      if (!a || !bUp) continue;
      if (mods[q + 1].m !== mods[q].m + 1) doc.setLineDashPattern([3, 2], 0);
      path([[a[0], a[1]], [a[0] - 6, a[1]], [a[0] - 6, bUp[1]], [bUp[0], bUp[1]]], C.purple, 1.6);
      doc.setLineDashPattern([], 0);
    }

    // Orange SAS cables, routed to the right of the back rack: server 1 to each tape drive
    var chan0 = backX + rackW + 8, step = Math.min(5.5, 40 / Math.max(1, nCables));
    sasTargets.forEach(function (tg, k) {
      var s0 = sasSockets[k], xc = chan0 + k * step;
      path([[s0[0], s0[1]], [xc, s0[1]], [xc, tg.y], [tg.x, tg.y]], C.orange, nCables > 8 ? 1 : 1.6);
      socket(s0[0], s0[1], C.orange); socket(tg.x, tg.y, C.orange);
    });

    // Blue network: server to VMS box; library Ethernet to management network
    var vmsX = backX + 6, vmsW = 150, vmsY = 92, vmsH = 30;
    doc.setLineWidth(1.2); box(vmsX, vmsY, vmsW, vmsH, C.blueLight, C.blue, 4); doc.setLineWidth(0.3);
    font('bold', 8.5); color(C.forest); t('VMS Server & camera network', vmsX + vmsW / 2, vmsY + 13, { align: 'center' });
    font('normal', 6.3); t('VMS = video management system', vmsX + vmsW / 2, vmsY + 23, { align: 'center' });
    if (netSocket) {
      path([[netSocket[0], netSocket[1]], [netSocket[0], vmsY + vmsH + 5]], C.blue);
      arrowUp(netSocket[0], vmsY + vmsH, C.blue); socket(netSocket[0], netSocket[1], C.blue);
    }
    if (ethSocket) {
      var mgX = chan0 + nCables * step + 6, baseIt = mods[0];
      path([[ethSocket[0], ethSocket[1]], [ethSocket[0], baseIt.y + 2], [mgX, baseIt.y + 2], [mgX, rackTop - 2]], C.blue);
      arrowUp(mgX, rackTop - 7, C.blue); socket(ethSocket[0], ethSocket[1], C.blue);
      font('bold', 6); color(C.blue); t('to management network', mgX, rackTop - 11, { align: 'center' });
    }

    // ---------- Callouts on the right ----------
    var cx0 = 550, tx = 566, tw = W - 36 - tx;
    var ser = d.servers, exps = d.lib.modules - d.lib.libs;
    var driveWord = d.drives + ' ' + d.gen + ' (' + genLong(d.gen) + ') ' + (d.full ? 'full-height' : 'half-height') + ' tape ' + plural(d.drives, 'drive') + ', ' +
      d.writeDrives + ' writing' + (d.drives > d.writeDrives ? ' and ' + (d.drives - d.writeDrives) + ' standby' : '');
    var calls = [
      { n: 1, it: items[0], title: (ser > 1 ? ser + ' Tier-1 servers' : d.tier.list[0].s.u + 'U Tier-1 server') + ' running MARCIA software',
        body: 'Takes in the camera video and decides what stays on disk and what goes to tape. ' + (ser > 1 ? 'Sizes: ' + serverMix(d.tier) + '. ' : '') +
          'Front: ' + num(d.tier.drives) + ' hard drives of ' + d.hddTb + ' TB, the disk tier (Tier-1) for the newest ' + d.tierPct + '% of the video (' + num(d.tierTb) +
          ' TB, about the last ' + num(d.tierDays) + ' days), protected by RAID 6 (Redundant Array of Independent Disks) in groups of up to ' + SETTINGS.raidGroup + ' drives. Back: a hardware RAID controller card in ' +
          (ser > 1 ? 'each server; server 1 also has' : 'the server, and') + ' the SAS (Serial Attached SCSI) adapter ' + plural(d.hbas, 'card') +
          ' (HBA, host bus adapter), with one SAS cable to each tape drive (' + d.drives + ').' }
    ];
    var libsTxt = d.lib.libs > 1 ? d.lib.libs + ' × ' : '';
    calls.push({ n: callBase, it: mods[0],
      title: single ? libName + ' tape library (' + L.u + 'U)' : libsTxt + libName + ' base ' + plural(d.lib.libs, 'module') + ' (' + L.u + 'U' + (d.lib.libs > 1 ? ' each' : '') + ')',
      body: (d.lib.libs > 1 ? 'A ' + d.lib.key + ' library holds up to ' + L.maxModules + ' modules (' + num(L.maxModules * L.slots) + ' slots), so this system uses ' + d.lib.libs + ' libraries, each with its own base module. ' : '') +
        'Robot, control panel and ' + L.slots + ' cartridge slots. Back: ' + driveWord + ', each with its own SAS cable from server 1' +
        (d.drives > d.lib.per * d.lib.libs ? ' (the drives continue into the expansion modules)' : '') + '.' +
        (single ? '' : ' All the modules in blue make up ' + (d.lib.libs > 1 ? 'the LTO libraries.' : 'one LTO library.')) });
    if (exps > 0) calls.push({ n: callExp, it: mods[1] || mods[0], title: (exps > 1 ? exps + ' × ' : '') + libName + ' expansion ' + plural(exps, 'module') + ' (' + L.u + 'U' + (exps > 1 ? ' each' : '') + ')',
      body: L.slots + ' more cartridge slots' + (exps > 1 ? ' each' : '') + ', and room for more tape drives. Linked to the base module by expansion cables (purple), so ' +
        (d.lib.libs > 1 ? 'the modules of each library work together with one robot.' : 'all ' + d.lib.modules + ' modules work as one library with one robot.') });
    var free = d.slots - d.cartridges;
    calls.push({ n: (exps > 0 ? callExp : callBase) + 1, it: null, title: num(d.cartridges) + ' Cozaint LTO tape ' + plural(d.cartridges, 'cartridge') + ', ' + d.ltoTb + ' TB each',
      body: num(d.cartridges) + ' of the ' + num(d.slots) + ' slots used (green): the full ' + num(d.tb) + ' TB.' +
        (free > 0 ? ' The ' + num(free) + ' empty ' + plural(free, 'slot') + ' leave room to grow.' : '') });
    var cy = rackTop + 6;
    calls.forEach(function (cl) {
      var target = cl.it ? cl.it.y + 4 : cy;
      cy = Math.max(cy, target);
      circleNum(cl.n, cx0 + 7, cy);
      font('bold', 8); color(C.forest);
      var tl = doc.splitTextToSize(clean(cl.title), tw);
      tl.forEach(function (ln, i) { doc.text(ln, tx, cy + 3 + i * 10.5); });
      var by = cy + 3 + tl.length * 10.5;
      font('normal', 7.2); color(C.grey);
      var bl = doc.splitTextToSize(clean(cl.body), tw);
      bl.forEach(function (ln, i) { doc.text(ln, tx, by + i * 9.2); });
      cy = by + bl.length * 9.2 + 11;
    });

    // ---------- Cable key ----------
    var ky = Math.min(H - 64, Math.max(rackBottom, cy - 6) + 14);
    var links = d.lib.modules - d.lib.libs;
    font('bold', 8.5); color(C.forest); t('Cable key (back of rack)', 36, ky);
    var keyY = ky + 5, keyH = 30;
    doc.setLineWidth(0.6); box(36, keyY, W - 72, keyH, C.white, [216, 221, 212], 4); doc.setLineWidth(0.3);
    var keys = [
      [C.orange, 'SAS cables (' + d.drives + '): from the SAS adapter ' + plural(d.hbas, 'card') + ' (HBA) in server 1 to each tape drive'],
      [C.purple, links > 0 ? 'Library expansion links (' + links + '): ' + (d.lib.libs > 1 ? 'tie the modules of each library together' : 'tie the ' + d.lib.modules + ' modules into one library') : 'Library expansion links (0): one module, so none needed'],
      [C.blue, 'Network (' + (ser + d.lib.libs) + '): VMS server & camera network to the ' + plural(ser, 'server') + '; library management']
    ];
    var colW = (W - 72) / 3;
    keys.forEach(function (k, i) {
      var kx = 46 + i * colW;
      path([[kx, keyY + keyH / 2], [kx + 18, keyY + keyH / 2]], k[0], 2.6);
      font('normal', 7); color(C.forest);
      var ln = doc.splitTextToSize(clean(k[1]), colW - 34);
      ln.forEach(function (l, j) { doc.text(l, kx + 24, keyY + keyH / 2 + 2.5 - (ln.length - 1) * 4.2 + j * 8.4); });
    });
    font('normal', 6); color(C.grey);
    t('Illustration for planning, not to scale; back-panel layouts simplified and power cords not shown. Library per ' + libName + ' specifications.', W - 36, keyY + keyH + 10, { align: 'right' });
  }

  // ---------- Glossary (portrait pages at the end) ----------
  function glossary(doc, T, imgs, clean, colors) {
    var d = system(T), L = d.lib.L, libName = 'Qualstar ' + d.lib.key, single = L.maxModules === 1;
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 50;
    var GREEN = colors.green, FOREST = colors.forest, GREY = colors.grey;
    var big = d.tier.list[0].s;
    var gd = SETTINGS.glossaryDrive;
    var raid = 'RAID 6 (Redundant Array of Independent Disks, level 6)';
    // [picture, title, text, shown, photo credit (Qualstar only)]
    var entries = [
      ['photo-ref-server-' + big.u + 'u' + big.bays, 'Tier-1 server', 'A computer built to sit in a rack. It runs the MARCIA software, takes in the camera video and holds the hard drives of the disk tier (Tier-1) inside it, so no separate disk box is needed. Sizes: 2U with 12 drive bays, 3U with 16 and 4U with 24. Your system: ' +
        serverMix(d.tier) + '.', 'a reference picture of a ' + big.u + 'U unit with ' + big.bays + ' drive bays, to show what this kind of equipment looks like.', null, { draw: 'server', size: big }],
      ['drawing-marcia-software', 'MARCIA software', 'Cozaint’s software. It decides what video stays on hard drives for instant playback and what moves to tape for long-term keeping, and it keeps track of where every piece of video is.'],
      ['photo-hard-drive', 'Hard drive (3.5-inch, ' + d.hddTb + ' TB)', 'A spinning disk that stores data. Each drive here holds ' + d.hddTb + ' terabytes (TB). Your ' + num(d.tier.drives) + ' drives sit inside the Tier-1 ' +
        plural(d.servers, 'server') + ' and together keep the newest ' + d.tierPct + '% of the video.', 'a 3.5-inch enterprise hard drive.'],
      ['vector-raid', 'Hardware RAID controller card', 'A card inside each Tier-1 server that runs the server’s hard drives as ' + raid + ': the drives work in groups of up to ' + SETTINGS.raidGroup +
        ' (' + SETTINGS.raidData + ' holding video and ' + (SETTINGS.raidGroup - SETTINGS.raidData) + ' holding protection data in a full group' +
        (d.tier.lastGroup < SETTINGS.raidGroup ? '; your system’s last group has ' + d.tier.lastGroup + ' drives' : '') + '), so the video survives even if two drives in a group fail. It connects to the drives inside the server, so it needs no outside cables.', 'a drawing of a controller card.', null, { draw: 'raid' }],
      ['photo-sas-adapter', 'SAS adapter card (HBA, host bus adapter)', 'A card in Tier-1 server 1 that gives it SAS (Serial Attached SCSI, Small Computer System Interface) ports. Its SAS cables go only to the tape library: one cable to each tape drive.', 'a SAS adapter card with outside connectors.'],
      ['photo-sas-cable', 'SAS cable', 'The cable that carries data between the SAS adapter card and a tape drive. Shown in orange in the system drawing.', 'a 1-meter mini-SAS HD cable.'],
      ['drawing-disk-tier', 'Disk tier (Tier-1)', 'The small amount of fast hard-drive storage that holds the newest video (about the last ' + num(d.tierDays) + ' days for your system) so it can be played back instantly. Older video lives on tape. ' +
        'Two drives in every RAID group hold protection data instead of video (about ' + Math.round(SETTINGS.raidGroup / SETTINGS.raidData * 100 - 100) + '% more raw disk in a full group of ' + SETTINGS.raidGroup + ').'],
      [LIB_PHOTO[d.lib.key] || 'drawing-tape-library', 'Tape library (' + libName + ')', 'A robot-operated cabinet that holds tape cartridges and tape drives and loads the cartridges into the drives automatically. ' +
        (single ? 'The ' + d.lib.key + ' is a single ' + L.u + 'U unit with ' + L.slots + ' cartridge slots.' : 'The ' + d.lib.key + ' is built from stackable ' + L.u + 'U modules of ' + L.slots + ' slots each; in the drawing every module of the library has the same blue color.'),
        LIB_PHOTO[d.lib.key] ? libName + ' tape library' + (single ? '' : ' (base module)') + ', front view.' : null, LIB_PHOTO[d.lib.key] ? 'Qualstar' : null]
    ];
    if (!single) {
      entries.push([d.lib.key === 'Q80' ? 'photo-q80-base-module' : 'photo-q40-base-module', 'Base module', 'The first module of the library. It holds the robot, the control panel, ' + L.slots + ' cartridge slots and the first tape drives.',
        'Qualstar ' + d.lib.key + ' base module.', 'Qualstar']);
      // Expansion module picture: the Qualstar Q80 photo (Jay's decision, 2026-12-10)
      entries.push(['photo-q80-base-module', 'Expansion module', 'A module that stacks under the base module and adds ' + L.slots + ' more cartridge slots and room for more tape drives. Modules are linked with expansion cables (purple in the drawing) so they work as one library.',
        'Qualstar Q80, front view.', 'Qualstar']);
    }
    entries.push(['photo-lto-drive', gd + ' tape drive', 'The device that writes video to tape cartridges and reads it back. LTO means Linear Tape-Open. Drives come half-height or full-height (taking half or all of a drive bay). Your system uses ' +
      num(d.drives) + ' ' + d.gen + ' ' + (d.full ? 'full-height' : 'half-height') + ' ' + plural(d.drives, 'drive') +
      (d.drives > d.writeDrives ? ': ' + (d.writeDrives === 1 ? 'one writes' : d.writeDrives + ' write') + ' and ' + (d.drives - d.writeDrives === 1 ? 'one is a standby.' : (d.drives - d.writeDrives) + ' are standbys.') : '.') +
      ' Drives of each generation look much the same.', 'a reference picture of an LTO tape drive, to show what this kind of equipment looks like.', null, { draw: 'drive' }]);
    entries.push(['photo-lto-cartridge', 'Cozaint LTO tape cartridge', 'The tape itself, in a small plastic case. Each cartridge in your system holds ' + d.ltoTb + ' TB. Cartridges on the shelf use no power and are rated for ' + d.tapeLife + ' years in archive.', 'a Cozaint LTO tape cartridge.']);
    entries.push(['drawing-cartridge-slot', 'Cartridge slot', 'A storage space for one cartridge inside the library. Green slots in the drawing hold cartridges; dark slots are free for growth.']);
    entries.push(['drawing-rack-unit', 'Rack unit (U)', 'The standard height measure for equipment in a rack: 1U equals 1.75 inches. A 2U server is 3.5 inches tall. This whole system takes ' + d.rackU + 'U.']);
    entries.push(['photo-ethernet-cable', 'Ethernet and management network', 'Ethernet is the ordinary network cable and plug. The library’s Ethernet port connects to the management network so staff can check its status and settings from a web browser.', 'a standard Ethernet network cable with its RJ45 plug.']);
    entries.push(['drawing-vms', 'VMS server & camera network', 'Your existing video system: the cameras and the VMS (video management system) server that records them. It sends the video to the MARCIA server.']);

    doc.addPage('letter', 'p');
    var y = M;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(GREEN[0], GREEN[1], GREEN[2]);
    doc.text('Glossary', M, y + 6); y += 24;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(GREY[0], GREY[1], GREY[2]);
    doc.splitTextToSize(clean('Each part in the system drawing. Photos are reference pictures that show what each kind of part looks like; the equipment supplied may look different. Entries that are ideas rather than one product show a simple drawing.'), W - 2 * M)
      .forEach(function (ln) { doc.text(ln, M, y); y += 12; });
    y += 10;

    var imgW = 140, imgH = imgW * 440 / 720, tx = M + imgW + 16, tw = W - M - tx;
    entries.forEach(function (e) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
      var tl = doc.splitTextToSize(clean(e[1]), tw);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
      var bl = doc.splitTextToSize(clean(e[2]), tw);
      doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5);
      var img = imgs[e[0]], drawn = !img && e[5];
      var shownTxt = e[3] ? (drawn && e[5].draw !== 'raid' ? 'a drawing of ' + e[3].replace(/^(a|an) reference picture of (a|an) /, '$2 ') : e[3]) : null;
      var sl = shownTxt ? doc.splitTextToSize(clean('Shown: ' + shownTxt), tw) : [];
      var textH = tl.length * 13 + bl.length * 12 + (sl.length ? 4 + sl.length * 11 : 0);
      var rowH = Math.max(imgH + (e[4] ? 12 : 0), textH) + 18;
      if (y + rowH > H - 50) { doc.addPage('letter', 'p'); y = M; }
      // picture
      if (img) doc.addImage(img.data, img.fmt, M, y, imgW, imgH);
      else if (drawn) vectorPicture(doc, M, y, imgW, imgH, e[5]);
      doc.setDrawColor(216, 221, 212); doc.setLineWidth(0.5); doc.rect(M, y, imgW, imgH, 'S'); doc.setLineWidth(0.2);
      if (e[4]) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(GREY[0], GREY[1], GREY[2]);
        doc.text(clean('Photo: ' + e[4]), M + imgW / 2, y + imgH + 9, { align: 'center' });
      }
      // text
      var ty = y + 9;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(FOREST[0], FOREST[1], FOREST[2]);
      tl.forEach(function (ln) { doc.text(ln, tx, ty); ty += 13; });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(GREY[0], GREY[1], GREY[2]);
      bl.forEach(function (ln) { doc.text(ln, tx, ty); ty += 12; });
      if (sl.length) {
        ty += 4; doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5);
        sl.forEach(function (ln) { doc.text(ln, tx, ty); ty += 11; });
      }
      y += rowH;
      doc.setDrawColor(230, 233, 226); doc.line(M, y - 9, W - M, y - 9);
    });
  }

  // Simple drawings for glossary entries that have no photo yet
  function vectorPicture(doc, x, y, w, h, spec) {
    doc.setFillColor(245, 243, 238); doc.rect(x, y, w, h, 'F');
    if (spec.draw === 'server') {
      var s = spec.size, bx = x + 12, bw = w - 24, bh = Math.min(h - 16, s.u * 15), by = y + (h - bh) / 2;
      doc.setFillColor(42, 47, 51); doc.roundedRect(bx, by, bw, bh, 2, 2, 'F');
      var g = 1.4, cw = (bw - 8 - (s.cols - 1) * g) / s.cols, rh = (bh - 8 - (s.rows - 1) * g) / s.rows;
      for (var i = 0; i < s.bays; i++) {
        var cx = bx + 4 + (i % s.cols) * (cw + g), cy = by + 4 + Math.floor(i / s.cols) * (rh + g);
        doc.setFillColor(124, 135, 144); doc.rect(cx, cy, cw, rh, 'F');
        doc.setFillColor(61, 214, 140); doc.circle(cx + cw - 2.5, cy + rh / 2, 0.8, 'F');
      }
    } else if (spec.draw === 'raid') {
      var px = x + 22, pw = w - 44, ph = h * 0.5, py = y + (h - ph) / 2 - 4;
      doc.setFillColor(20, 72, 80); doc.roundedRect(px, py, pw, ph, 2, 2, 'F');
      doc.setFillColor(30, 34, 38); doc.rect(px + pw * 0.38, py + ph * 0.22, pw * 0.26, ph * 0.5, 'F');
      doc.setFillColor(150, 160, 166);
      for (var k = 0; k < 2; k++) doc.rect(px + pw - 22, py + 6 + k * 12, 16, 8, 'F');
      doc.setFillColor(200, 170, 60);
      for (var p = 0; p < 18; p++) doc.rect(px + 10 + p * ((pw * 0.6) / 18), py + ph, (pw * 0.6) / 18 - 1, 6, 'F');
    } else if (spec.draw === 'drive') {
      var dx = x + 16, dw = w - 32, dh = h * 0.42, dy = y + (h - dh) / 2;
      doc.setFillColor(42, 47, 51); doc.roundedRect(dx, dy, dw, dh, 2, 2, 'F');
      doc.setFillColor(20, 22, 24); doc.rect(dx + dw * 0.2, dy + dh * 0.38, dw * 0.6, dh * 0.24, 'F');
      doc.setFillColor(61, 214, 140); doc.circle(dx + dw - 10, dy + dh / 2, 1.4, 'F');
    }
  }

  window.COZAINT_SOLUTION = { settings: SETTINGS, libraries: LIBRARIES, images: IMAGES, size: size, system: system, drawing: drawing, glossary: glossary };
})();
