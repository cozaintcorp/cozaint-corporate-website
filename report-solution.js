// Cozaint "Download solution" PDF: the build-out drawing (page 1) and the glossary (last pages).
// The drawing is redrawn from each customer's own calculator numbers with jsPDF shapes.
// report.js calls COZAINT_SOLUTION.drawing(...) and COZAINT_SOLUTION.glossary(...).
//
// HARDWARE SETTINGS still waiting for Jay (change here; nothing else needs editing):
//   driveHeight        'half' = half-height LTO drives, 3 per Q40 module (approved v7 drawing)
//                      'full' = full-height LTO drives, 1 per Q40 module
//   enclosure          'jbod60' = 4U, 60-bay disk enclosure (approved v7 drawing, calculator price)
//                      'jbod24' = 2U Supermicro SuperChassis 826SE1C-R1K02JBOD2, 24 bays
//   sasCardConnectors  outside SAS connectors per adapter card (4 = one card for 3 cables, as in v7;
//                      2 = Broadcom HBA 9500-8e, which would show a second card)
(function () {
  var SETTINGS = { driveHeight: 'half', enclosure: 'jbod60', sasCardConnectors: 4 };

  var ENCLOSURES = {
    jbod60: { u: 4, bays: 60, rows: 4, cols: 15, name: '4U disk enclosure', photo: null,
      shown: 'a Supermicro 60-bay 4U disk enclosure (946SE1C-R1K66JBOD).' },
    jbod24: { u: 2, bays: 24, rows: 2, cols: 12, name: '2U disk enclosure', photo: 'photo-disk-enclosure-24bay',
      shown: 'Supermicro SuperChassis 826SE1C-R1K02JBOD2, a 2U enclosure with 24 bays (12 in front, 12 in a middle row).' }
  };
  var SLOTS_PER_MODULE = 40, Q40_MAX_MODULES = 16, SERVER_U = 2, MODULE_U = 3, MAX_MODULES_SHOWN = 6;

  var IMAGES = ['photo-server', 'drawing-marcia-software', 'photo-sas-adapter', 'photo-sas-cable', 'photo-disk-enclosure-24bay',
    'photo-hard-drive', 'drawing-disk-tier', 'drawing-tape-library', 'photo-q40-base-module', 'drawing-expansion-module',
    'photo-lto-drive', 'photo-lto-cartridge', 'drawing-cartridge-slot', 'drawing-rack-unit', 'photo-ethernet-cable', 'drawing-vms'];

  // Colors (match the approved drawing)
  var C = {
    page: [245, 243, 238], forest: [15, 46, 36], grey: [91, 102, 96], green: [61, 214, 140], greenDark: [0, 138, 94],
    rack: [58, 63, 68], rackIn: [30, 34, 38], box: [42, 47, 51], boxLine: [72, 79, 85], part: [52, 58, 63], dim: [27, 31, 34],
    label: [150, 160, 166], white: [255, 255, 255], blue: [47, 122, 217], blueFill: [31, 78, 122], blueLight: [232, 240, 251],
    orange: [232, 112, 58], purple: [138, 79, 216], card: [18, 66, 46], circle: [220, 243, 230], bay: [124, 135, 144]
  };

  function genName(tb) { return tb === 12 ? 'LTO-8' : tb === 18 ? 'LTO-9' : 'LTO-10'; }
  function genLong(tb) { var g = genName(tb).split('-')[1]; return 'Linear Tape-Open, generation ' + g; }
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function plural(n, one, many) { return n === 1 ? one : (many || one + 's'); }

  // ---------- Everything the drawing and glossary need, from the customer's numbers ----------
  function system(T) {
    var last = T.last, r = last.r, calc = last.calc, s = r.system || {};
    var p = T.prices();
    var enc = ENCLOSURES[SETTINGS.enclosure] || ENCLOSURES.jbod60;
    var tierDrives = s.tierDrives || 0;
    var enclosures = tierDrives > 0 ? Math.ceil(tierDrives / enc.bays) : 0;
    var servers = Math.max(1, s.servers || 1);
    var drives = Math.max(1, s.tapeDrives || calc.tapeDrives || 1);
    var writeDrives = Math.min(drives, calc.writeDrives || Math.max(1, drives - 1));
    var perModule = SETTINGS.driveHeight === 'full' ? 1 : 3;
    var cartridges = Math.max(0, r.cartridges || 0);
    var modules = Math.max(1, Math.ceil(cartridges / SLOTS_PER_MODULE), Math.ceil(drives / perModule));
    var frac = p.tape_system.disk_tier_fraction;
    return {
      cameras: parseInt((document.getElementById('calcCameras') || {}).value, 10) || 0,
      years: r.years, retention: calc.retentionDays, tb: r.tb, ltoTb: calc.ltoCapacity, gen: genName(calc.ltoCapacity),
      cartridges: cartridges, modules: modules, libs: Math.ceil(modules / Q40_MAX_MODULES), slots: modules * SLOTS_PER_MODULE,
      drives: drives, writeDrives: writeDrives, perModule: perModule, full: SETTINGS.driveHeight === 'full',
      servers: servers, enc: enc, enclosures: enclosures, tierDrives: tierDrives,
      tierTb: s.tierTb || r.tb * frac, tierPct: Math.round(frac * 100), tierDays: Math.round(calc.retentionDays * frac),
      hddTb: T.hdd().capacity, sasCables: enclosures + drives, tapeLife: T.tapeLife ? T.tapeLife() : 30,
      rackU: servers * SERVER_U + enclosures * enc.u + modules * MODULE_U
    };
  }
  function retentionText(days) {
    if (days % 365 === 0) { var y = days / 365; return y + plural(y, ' year'); }
    return num(days) + plural(days, ' day');
  }

  // ---------- Page 1: build-out drawing (landscape letter) ----------
  function drawing(doc, T, logo, clean) {
    var d = system(T);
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

    // Background
    fill(C.page); doc.rect(0, 0, W, H, 'F');

    // Title
    if (logo) doc.addImage(logo.data, 'PNG', 36, 22, 78, 78 * logo.h / logo.w);
    font('bold', 18); color(C.forest); t('What your Cozaint MARCIA system looks like', 36, 66);
    font('normal', 8.5); color(C.grey);
    t('Qualstar Q40 tape library · Your system: ' + num(d.cameras) + ' cameras, video kept ' + retentionText(d.retention) + ', ' + num(d.tb) +
      ' TB (terabytes) · ' + d.rackU + 'U of rack space (U = rack unit, 1.75 inches)', 36, 80);

    // ---------- Items in the rack, top to bottom ----------
    var items = [], extraDisk = '';
    items.push({ type: 'server', idx: 1, u: SERVER_U, call: 1 });
    if (d.enclosures > 0) items.push({ type: 'enc', idx: 1, u: d.enc.u, call: 2, drives: Math.min(d.tierDrives, d.enc.bays) });
    var moreEnc = d.enclosures - 1, moreSrv = d.servers - 1;
    if (moreEnc > 0 && moreEnc <= 2 && moreSrv === 0) {
      for (var e = 2; e <= d.enclosures; e++) items.push({ type: 'enc', idx: e, u: d.enc.u, call: 2, drives: Math.min(d.enc.bays, d.tierDrives - (e - 1) * d.enc.bays) });
    } else if (moreEnc > 0 || moreSrv > 0) {
      extraDisk = '+ ' + (moreEnc > 0 ? moreEnc + ' more disk ' + plural(moreEnc, 'enclosure') : '') +
        (moreEnc > 0 && moreSrv > 0 ? ' and ' : '') + (moreSrv > 0 ? moreSrv + ' more ' + plural(moreSrv, 'server') : '') + ' (same as above)';
      items.push({ type: 'band', u: 1, text: extraDisk });
    }
    var callBase = d.enclosures > 0 ? 3 : 2, callExp = callBase + 1;
    var shown = [];
    if (d.modules <= MAX_MODULES_SHOWN) { for (var m = 0; m < d.modules; m++) shown.push(m); }
    else { shown = [0, 1, 2, 'band', d.modules - 1]; }
    shown.forEach(function (m) {
      if (m === 'band') { var hidden = d.modules - 4; items.push({ type: 'band', u: 1, text: '+ ' + hidden + ' more ' + plural(hidden, 'module') + (d.libs > 1 ? ', in ' + d.libs + ' libraries' : '') + ' (same as above)', link: true }); return; }
      var filled = Math.max(0, Math.min(SLOTS_PER_MODULE, d.cartridges - m * SLOTS_PER_MODULE));
      items.push({ type: 'module', m: m, u: MODULE_U, call: m === 0 ? callBase : callExp, filled: filled });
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
        box(x, yy, w, h, C.dim, C.boxLine, 2);
        font('bold', Math.min(6.5, h * 0.42)); color(C.label); t(it.text, x + w / 2, yy + h / 2 + 2, { align: 'center' });
        box(backX + ix, yy, w, h, C.dim, C.boxLine, 2);
        t(it.text, backX + ix + w / 2, yy + h / 2 + 2, { align: 'center' });
        return;
      }
      box(x, yy, w, h, C.box, C.boxLine, 2);
      if (it.type === 'server') {
        for (var i = 0; i < 8; i++) {
          var cx = x + 6 + i * 13.5;
          box(cx, yy + 4, 10, h - 8, C.part, [90, 98, 105], 1);
          fill(C.green); doc.circle(cx + 5, yy + h - 7, 1, 'F');
        }
        font('bold', 7.5); color(C.white); t('2U SERVER', x + 118, yy + h / 2 - 1);
        font('bold', 6.5); color(C.green); t('MARCIA software', x + 118, yy + h / 2 + 8);
      } else if (it.type === 'enc') {
        var gw = 112, rows = d.enc.rows, cols = d.enc.cols, g2 = 1.4;
        var bw = (gw - (cols - 1) * g2) / cols, bh = (h - 8 - (rows - 1) * g2) / rows;
        for (var b = 0; b < rows * cols; b++) {
          var bx = x + 5 + (b % cols) * (bw + g2), by = yy + 4 + Math.floor(b / cols) * (bh + g2);
          if (b < it.drives) { box(bx, by, bw, bh, C.bay, [160, 170, 178], 0.5); fill(C.green); doc.circle(bx + bw / 2, by + bh - 2, 0.7, 'F'); }
          else box(bx, by, bw, bh, C.dim, [55, 61, 66], 0.5);
        }
        var lx = x + 122;
        font('bold', 7.2); color(C.white);
        t(d.enc.u + 'U DISK', lx, yy + h / 2 - 7); t('ENCLOSURE', lx, yy + h / 2 + 1.5);
        font('bold', 6.8); color(C.green); t(it.drives + ' of ' + d.enc.bays + ' bays', lx, yy + h / 2 + 10);
      } else if (it.type === 'module') {
        fill(C.blue); doc.rect(x, yy, 3, h, 'F');
        var sw = (112 - 19 * 1.1) / 20, rh = h > 40 ? (h - 20) / 2 : (h - 10) / 2;
        for (var s = 0; s < 40; s++) {
          var sx = x + 8 + (s % 20) * (sw + 1.1), sy = yy + 6 + Math.floor(s / 20) * (rh + 3);
          if (s < it.filled) box(sx, sy, sw, rh, C.green); else box(sx, sy, sw, rh, C.dim, [55, 61, 66]);
        }
        var mx = x + 126, base = it.m === 0;
        font('bold', 7); color(C.white);
        t(base ? 'BASE' : 'EXPANSION', mx, yy + 13); t('MODULE · 3U', mx, yy + 21.5);
        font('bold', 6.8); color(C.green); t(it.filled + ' of 40 slots', mx, yy + 30.5);
        if (base) {
          doc.setLineWidth(0.7); box(mx - 1, yy + h - 17, 50, 11, [15, 32, 52], C.blue, 2); doc.setLineWidth(0.3);
          font('normal', 5.8); color(C.white); t('QUALSTAR Q40', mx + 24, yy + h - 9.6, { align: 'center' });
        }
      }
    });

    // ---------- Back of rack ----------
    var sasSockets = [], sasTargets = [], expSockets = {}, netSocket = null, ethSocket = null;
    function partLabel(str, x, yy, size, c) { font('bold', size || 5.6); color(c || C.label); t(str, x, yy); }
    var drawnDrives = [];
    items.forEach(function (it) {
      var x = backX + ix, w = iw, yy = it.y, h = it.h;
      if (it.type === 'band') return;
      box(x, yy, w, h, C.box, C.boxLine, 2);
      if (it.type === 'server') {
        netSocket = [x + 14, yy + h * 0.5];
        socket(netSocket[0], netSocket[1], C.blue);
        partLabel('NETWORK', x + 4, yy + h - 4, 5);
        box(x + 32, yy + 5, 34, h - 10, C.part, C.boxLine, 1.5); partLabel('POWER', x + 49, yy + h / 2 + 2, 5.2);
        box(x + 70, yy + 5, 34, h - 10, C.part, C.boxLine, 1.5); partLabel('POWER', x + 87, yy + h / 2 + 2, 5.2);
        doc.text('', 0, 0);
        it.cardX = x + 112; it.cardY = yy + 3; it.cardH = h - 6;
      } else if (it.type === 'enc') {
        var ih = h * 0.46;
        box(x + 5, yy + 4, 82, ih - 2, C.part, C.boxLine, 1.5); box(x + 93, yy + 4, 82, ih - 2, C.part, C.boxLine, 1.5);
        partLabel('INPUT/OUTPUT MODULE 1', x + 9, yy + 11, 4.8, C.white); partLabel('INPUT/OUTPUT MODULE 2', x + 97, yy + 11, 4.8, C.white);
        var sy = yy + 4 + (ih - 2) * 0.68;
        socket(x + 63, sy, C.orange); socket(x + 71, sy, C.boxLine); socket(x + 79, sy, C.boxLine);
        socket(x + 151, sy, C.boxLine); socket(x + 159, sy, C.boxLine); socket(x + 167, sy, C.boxLine);
        sasTargets.push({ x: x + 63, y: sy, under: yy + 4 + ih + 1, kind: 'enc' });
        box(x + 5, yy + ih + 5, 82, h - ih - 9, C.part, C.boxLine, 1.5); box(x + 93, yy + ih + 5, 82, h - ih - 9, C.part, C.boxLine, 1.5);
        partLabel('POWER', x + 46, yy + ih + (h - ih) / 2 + 3, 5.2); partLabel('POWER', x + 134, yy + ih + (h - ih) / 2 + 3, 5.2);
        doc.text('', 0, 0);
      } else if (it.type === 'module') {
        fill(C.blue); doc.rect(x, yy, 3, h, 'F');
        var m = it.m, base = m === 0, lastShown = it === items[items.length - 1] || m === d.modules - 1;
        var rowH = (h - 8) / 3 - 1.5;
        var rowsUsed = [];
        for (var k = 0; k < d.drives; k++) {
          var mod = Math.floor(k / d.perModule);
          if (mod === m) rowsUsed.push(k);
        }
        var row = 0;
        rowsUsed.forEach(function (k) {
          var span = d.full ? 2 : 1;
          var ry = yy + 4 + row * (rowH + 1.5), rh = rowH * span + 1.5 * (span - 1);
          doc.setLineWidth(0.6); box(x + 6, ry, 104, rh, C.blueFill, C.blue, 1.5); doc.setLineWidth(0.3);
          font('bold', 5.4); color(C.white);
          t(d.gen + ' DRIVE ' + (k + 1) + ' · ' + (k < d.writeDrives ? 'WRITES' : 'STANDBY') + (d.full ? ' (FULL-HEIGHT)' : ''), x + 10, ry + rh / 2 + 2);
          socket(x + 104, ry + rh / 2, C.orange);
          sasTargets.push({ x: x + 104, y: ry + rh / 2, kind: 'drive' });
          drawnDrives.push(k);
          row += span;
        });
        for (; row < 3; row++) {
          var ey = yy + 4 + row * (rowH + 1.5);
          box(x + 6, ey, 104, rowH, C.dim, C.boxLine, 1.5);
          font('bold', 5.2); color([95, 104, 110]); t('EMPTY DRIVE BAY', x + 10, ey + rowH / 2 + 2);
        }
        // middle column: control (base) / expansion connectors
        box(x + 114, yy + 4, 36, h - 8, C.part, C.boxLine, 1.5);
        if (base) {
          ethSocket = [x + 119, yy + h * 0.36];
          socket(ethSocket[0], ethSocket[1], C.blue); partLabel('ETHERNET', x + 124, yy + h * 0.36 + 2, 4.4, C.white);
          partLabel('CONTROL', x + 122, yy + h * 0.72, 4.8, C.white);
        } else {
          expSockets['up' + m] = [x + 119, yy + 11];
          socket(x + 119, yy + 11, C.purple); partLabel('EXPANSION', x + 124, yy + 13, 4.4, C.white);
        }
        if (!lastShown && d.modules > 1) {
          expSockets['down' + m] = [x + 119, yy + h - 11];
          socket(x + 119, yy + h - 11, C.purple); partLabel('EXPANSION', x + 124, yy + h - 9, 4.4, C.white);
        }
        // right column: power
        if (base) {
          box(x + 153, yy + 4, 23, (h - 11) / 2, C.part, C.boxLine, 1.5); partLabel('POWER', x + 155.5, yy + 4 + (h - 11) / 4 + 2, 4.8);
          box(x + 153, yy + 7 + (h - 11) / 2, 23, (h - 11) / 2, C.part, C.boxLine, 1.5); partLabel('POWER', x + 155.5, yy + 7 + 3 * (h - 11) / 4 + 2, 4.8);
        } else {
          box(x + 153, yy + 4, 23, h - 8, C.part, C.boxLine, 1.5); partLabel('POWER', x + 155.5, yy + h / 2 + 2, 4.8);
        }
        doc.text('', 0, 0);
      }
    });

    // SAS adapter card(s) on the server, one socket per cable drawn
    var srv = items[0];
    var nCables = sasTargets.length;
    var cards = Math.max(1, Math.ceil(nCables / SETTINGS.sasCardConnectors));
    doc.setLineWidth(0.6); box(srv.cardX, srv.cardY, 58, srv.cardH, C.card, C.greenDark, 1.5); doc.setLineWidth(0.3);
    font('bold', 5.8); color(C.white);
    var cardLabel = cards > 1 ? [cards + ' SAS', 'ADAPTER', 'CARDS'] : ['SAS', 'ADAPTER', 'CARD'];
    cardLabel.forEach(function (ln, i) { t(ln, srv.cardX + 26, srv.cardY + srv.cardH / 2 - 5 + i * 6.5, { align: 'center' }); });
    for (var c = 0; c < nCables; c++) {
      var syy = srv.cardY + 5 + (srv.cardH - 10) * (nCables === 1 ? 0.5 : c / (nCables - 1));
      sasSockets.push([srv.cardX + 55, syy]);
    }

    // Purple library expansion links
    var mods = items.filter(function (it) { return it.type === 'module'; });
    for (var q = 0; q < mods.length - 1; q++) {
      var a = expSockets['down' + mods[q].m], bUp = expSockets['up' + mods[q + 1].m];
      if (!a || !bUp) continue;
      if (mods[q + 1].m !== mods[q].m + 1) doc.setLineDashPattern([3, 2], 0);
      path([[a[0], a[1]], [a[0] - 6, a[1]], [a[0] - 6, bUp[1]], [bUp[0], bUp[1]]], C.purple, 1.6);
      doc.setLineDashPattern([], 0);
    }

    // Orange SAS cables, routed to the right of the back rack
    var chan0 = backX + rackW + 8;
    sasTargets.forEach(function (tg, k) {
      var s0 = sasSockets[k], xc = chan0 + k * 5.5;
      if (tg.kind === 'enc') path([[s0[0], s0[1]], [xc, s0[1]], [xc, tg.under + 3], [tg.x, tg.under + 3], [tg.x, tg.y]], C.orange);
      else path([[s0[0], s0[1]], [xc, s0[1]], [xc, tg.y], [tg.x, tg.y]], C.orange);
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
      var mgX = chan0 + nCables * 5.5 + 6, baseIt = mods[0];
      path([[ethSocket[0], ethSocket[1]], [ethSocket[0], baseIt.y + 2], [mgX, baseIt.y + 2], [mgX, rackTop - 2]], C.blue);
      arrowUp(mgX, rackTop - 7, C.blue); socket(ethSocket[0], ethSocket[1], C.blue);
      font('bold', 6); color(C.blue); t('to management network', mgX, rackTop - 11, { align: 'center' });
    }

    // ---------- Callouts on the right ----------
    var cx0 = 550, tx = 566, tw = W - 36 - tx;
    var ser = d.servers, encs = d.enclosures, exps = d.modules - d.libs;
    var driveWord = d.drives + ' ' + d.gen + ' (' + genLong(d.ltoTb) + ') tape ' + plural(d.drives, 'drive') + ', ' +
      d.writeDrives + ' writing' + (d.drives > d.writeDrives ? ' and ' + (d.drives - d.writeDrives) + ' standby' : '');
    var calls = [
      { n: 1, it: items[0], title: (ser > 1 ? ser + ' × 2U servers' : '2U server') + ' running MARCIA software',
        body: 'Takes in the camera video and decides what stays on disk and what goes to tape. Back: its SAS (Serial Attached SCSI) adapter ' +
          plural(cards, 'card') + ' ' + plural(cards, 'sends', 'send') + ' out ' + d.sasCables + ' SAS ' + plural(d.sasCables, 'cable') + '.' }
    ];
    if (encs > 0) calls.push({ n: 2, it: items[1], title: 'Disk tier: ' + (encs > 1 ? encs + ' × ' : '') + d.enc.u + 'U disk ' + plural(encs, 'enclosure'),
      body: num(d.tierDrives) + ' hard drives of ' + d.hddTb + ' TB (' + num(d.tierDrives) + ' of ' + num(encs * d.enc.bays) + ' bays): the newest ' + d.tierPct +
        '% of the video (' + num(d.tierTb) + ' TB, about the last ' + num(d.tierDays) + ' days). Back: ' + encs + ' SAS ' + plural(encs, 'cable') + ' from the server.' });
    calls.push({ n: callBase, it: mods[0], title: (d.libs > 1 ? d.libs + ' \u00d7 ' : '') + 'Qualstar Q40 Base ' + plural(d.libs, 'Module') + ' (3U' + (d.libs > 1 ? ' each' : '') + ')',
      body: (d.libs > 1 ? 'A Q40 library holds up to ' + Q40_MAX_MODULES + ' modules (' + Q40_MAX_MODULES * SLOTS_PER_MODULE + ' slots), so this system uses ' + d.libs + ' libraries, each with its own base module. ' : '') +
        'Robot, control panel and 40 cartridge slots. Back: ' + (d.drives <= d.perModule ? 'the ' : '') + driveWord + ', each with its own SAS cable from the server' +
        (d.drives > d.perModule ? ' (the drives fill the base module and continue into the expansion modules)' : '') + '.' });
    if (exps > 0) calls.push({ n: callExp, it: mods[1], title: (exps > 1 ? exps + ' × ' : '') + 'Qualstar Q40 Expansion ' + plural(exps, 'Module') + ' (3U' + (exps > 1 ? ' each' : '') + ')',
      body: '40 more cartridge slots' + (exps > 1 ? ' each' : '') + '. Linked to the base module by expansion connection cables, so ' +
        (d.libs > 1 ? 'the modules of each library work together with one robot.' : 'all ' + d.modules + ' modules work as one library with one robot.') });
    var free = d.slots - d.cartridges;
    calls.push({ n: (exps > 0 ? callExp : callBase) + 1, it: null, title: num(d.cartridges) + ' Cozaint Certified ' + d.gen + ' ' + plural(d.cartridges, 'cartridge') + ', ' + d.ltoTb + ' TB each',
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
      font('normal', 7.4); color(C.grey);
      var bl = doc.splitTextToSize(clean(cl.body), tw);
      bl.forEach(function (ln, i) { doc.text(ln, tx, by + i * 9.6); });
      cy = by + bl.length * 9.6 + 12;
    });

    // ---------- Cable key ----------
    var ky = Math.max(rackBottom, cy - 6) + 14;
    var links = d.modules - d.libs;
    font('bold', 8.5); color(C.forest); t('Cable key (back of rack)', 36, ky);
    var keyY = ky + 5, keyH = 30;
    doc.setLineWidth(0.6); box(36, keyY, W - 72, keyH, C.white, [216, 221, 212], 4); doc.setLineWidth(0.3);
    var keys = [
      [C.orange, 'SAS cables (' + d.sasCables + '): server to disk ' + plural(encs, 'enclosure') + ', and server to each tape drive'],
      [C.purple, links > 0 ? 'Library expansion links (' + links + '): ' + (d.libs > 1 ? 'tie the modules of each library together' : 'tie the ' + d.modules + ' modules into one library') : 'Library expansion links (0): one module, so none needed'],
      [C.blue, 'Network (' + (ser + 1) + '): VMS server & camera network to the ' + plural(ser, 'server') + '; library management']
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
    t('Illustration for planning, not to scale; back-panel layouts simplified and power cords not shown. Library per Qualstar Q40 specifications.', W - 36, keyY + keyH + 10, { align: 'right' });
  }

  // ---------- Glossary (portrait pages at the end) ----------
  function glossary(doc, T, imgs, clean, colors) {
    var d = system(T);
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 50;
    var GREEN = colors.green, FOREST = colors.forest, GREY = colors.grey;
    var tierDaysText = 'about the last ' + num(d.tierDays) + ' days for your system';
    var entries = [
      ['photo-server', 'Server (2U)', 'A computer built to sit in a rack. In this system it runs the MARCIA software, takes in the camera video and sends it to the disk enclosure and the tape library.', 'Dell PowerEdge R760xs.', 'Dell'],
      ['drawing-marcia-software', 'MARCIA software', 'Cozaint’s software. It decides what video stays on hard drives for instant playback and what moves to tape for long-term keeping, and it keeps track of where every piece of video is.'],
      ['photo-sas-adapter', 'SAS adapter card (host bus adapter)', 'A card that plugs into the server and gives it SAS (Serial Attached SCSI, Small Computer System Interface) ports. SAS cables from these ports connect the server to the disk enclosure and the tape drives.', 'a Broadcom HBA 9500 series SAS adapter card.', 'Broadcom'],
      ['photo-sas-cable', 'SAS cable', 'The cable that carries data between the server and the disk enclosure or a tape drive. Shown in orange in the system drawing.', 'Sans Digital CB-SAN-44TO441M, a 1-meter mini-SAS HD (SFF-8644 to SFF-8644) cable.', 'Sans Digital'],
      [d.enc.photo || 'vector-enclosure', 'Disk enclosure (JBOD)', 'A box that holds hard drives and connects them to the server. JBOD means “just a bunch of disks”: the enclosure holds the drives, and the server and MARCIA manage them.', d.enc.photo ? d.enc.shown : 'drawing of ' + d.enc.shown, d.enc.photo ? 'Supermicro' : null],
      ['photo-hard-drive', 'Hard drive (3.5-inch, ' + d.hddTb + ' TB)', 'A spinning disk that stores data. Each drive here holds ' + d.hddTb + ' terabytes (TB). The ' + num(d.tierDrives) + ' drives together keep the newest ' + d.tierPct + '% of the video.', 'a Seagate Exos 3.5-inch enterprise hard drive.', 'Seagate'],
      ['drawing-disk-tier', 'Disk tier', 'The small amount of fast hard-drive storage that holds the newest video (' + tierDaysText + ') so it can be played back instantly. Older video lives on tape.'],
      ['drawing-tape-library', 'Tape library (Qualstar Q40)', 'A robot-operated cabinet that holds tape cartridges and tape drives. It loads cartridges into the drives automatically. The Q40 is built from stackable 3U modules.'],
      ['photo-q40-base-module', 'Base module', 'The first module of the library. It holds the robot, the control panel, 40 cartridge slots and the tape drives.', 'Qualstar Q40 base module, front view.', 'Qualstar'],
      ['drawing-expansion-module', 'Expansion module', 'A module that stacks under the base module and adds 40 more cartridge slots. Modules are linked with expansion cables (purple in the drawing) so they work as one library.', 'drawing of a Qualstar Q40 expansion module.'],
      ['photo-lto-drive', d.gen + ' tape drive (' + (d.full ? 'full-height' : 'half-height') + ')', 'The device that writes video to tape cartridges and reads it back. ' + d.gen + ' is ' + genLong(d.ltoTb) + ' (Linear Tape-Open). ' +
        (d.full ? 'Full-height means it takes the full height of a drive bay. ' : 'Half-height means it takes half the height of a full-size drive. ') +
        (d.drives > d.writeDrives ? (d.writeDrives === 1 ? 'One drive writes; ' : d.writeDrives + ' drives write; ') + (d.drives - d.writeDrives === 1 ? 'one more is a standby.' : (d.drives - d.writeDrives) + ' more are standbys.') : ''),
        'IBM LTO-10 tape drive. Qualstar’s Q Series drive assemblies are IBM drives in a Qualstar sled.', 'IBM'],
      ['photo-lto-cartridge', d.gen + ' cartridge (Cozaint Certified)', 'The tape itself, in a small plastic case. Each ' + d.gen + ' cartridge here holds ' + d.ltoTb + ' TB. Cartridges on the shelf use no power and are rated for ' + d.tapeLife + ' years in archive.', d.gen === 'LTO-10' ? null : 'Cozaint Certified LTO-10 cartridge (other generations look the same).'],
      ['drawing-cartridge-slot', 'Cartridge slot', 'A storage space for one cartridge inside the library. Green slots in the drawing hold cartridges; dark slots are free for growth.'],
      ['drawing-rack-unit', 'Rack unit (U)', 'The standard height measure for equipment in a rack: 1U equals 1.75 inches. A 2U server is 3.5 inches tall. This whole system takes ' + d.rackU + 'U.'],
      ['photo-ethernet-cable', 'Ethernet and management network', 'Ethernet is the ordinary network cable and plug. The library’s Ethernet port connects to the management network so staff can check its status and settings from a web browser.', 'a standard Ethernet network cable with its RJ45 plug.', 'Wikimedia Commons (public domain)'],
      ['drawing-vms', 'VMS server & camera network', 'Your existing video system: the cameras and the VMS (video management system) server that records them. It sends the video to the MARCIA server.']
    ];

    doc.addPage('letter', 'p');
    var y = M;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(GREEN[0], GREEN[1], GREEN[2]);
    doc.text('Glossary', M, y + 6); y += 24;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(GREY[0], GREY[1], GREY[2]);
    doc.splitTextToSize(clean('Each part in the system drawing. Hardware entries show a photo of the actual product; each photo belongs to the maker named under it. Entries that are ideas rather than one product show a simple drawing.'), W - 2 * M)
      .forEach(function (ln) { doc.text(ln, M, y); y += 12; });
    y += 10;

    var imgW = 140, imgH = imgW * 440 / 720, tx = M + imgW + 16, tw = W - M - tx;
    entries.forEach(function (e) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
      var tl = doc.splitTextToSize(clean(e[1]), tw);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
      var bl = doc.splitTextToSize(clean(e[2]), tw);
      doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5);
      var sl = e[3] ? doc.splitTextToSize(clean('Shown: ' + e[3]), tw) : [];
      var textH = tl.length * 13 + bl.length * 12 + (sl.length ? 4 + sl.length * 11 : 0);
      var rowH = Math.max(imgH + (e[4] ? 12 : 0), textH) + 18;
      if (y + rowH > H - 50) { doc.addPage('letter', 'p'); y = M; }
      // picture
      var img = imgs[e[0]];
      if (img) doc.addImage(img.data, img.fmt, M, y, imgW, imgH);
      else if (e[0] === 'vector-enclosure') vectorEnclosure(doc, M, y, imgW, imgH, d.enc);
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

  // Drawing of the enclosure front, used in the glossary when no photo is set
  function vectorEnclosure(doc, x, y, w, h, enc) {
    doc.setFillColor(245, 243, 238); doc.rect(x, y, w, h, 'F');
    var bx = x + 14, bw = w - 28, bh = enc.u * 13, by = y + (h - bh) / 2;
    doc.setFillColor(42, 47, 51); doc.roundedRect(bx, by, bw, bh, 2, 2, 'F');
    var cols = enc.cols, rows = enc.rows, g = 1.2, cw = (bw - 8 - (cols - 1) * g) / cols, rh = (bh - 8 - (rows - 1) * g) / rows;
    for (var i = 0; i < rows * cols; i++) {
      doc.setFillColor(124, 135, 144);
      doc.rect(bx + 4 + (i % cols) * (cw + g), by + 4 + Math.floor(i / cols) * (rh + g), cw, rh, 'F');
    }
  }

  window.COZAINT_SOLUTION = { settings: SETTINGS, images: IMAGES, drawing: drawing, glossary: glossary };
})();
