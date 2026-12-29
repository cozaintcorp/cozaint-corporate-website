// Intersec page only: shows the PDF's equipment drawing and the main equipment pictures on the page.
// The drawing comes from report-solution.js (the same code that draws page 1 of the PDF), so the page
// and the PDF always match. This file only turns its jsPDF drawing commands into an on-screen SVG.
(function () {
  var W = 792, H = 612; // same page size as the PDF drawing (landscape letter, points)
  var FONT = 'Helvetica, Arial, sans-serif';
  var pen = document.createElement('canvas').getContext('2d');
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function n(v) { return Math.round(v * 100) / 100; }

  function svgDoc() {
    var out = [], fill = '#000', stroke = '#000', color = '#000', lw = 0.3, dash = '', bold = false, size = 10, bottom = 0;
    var rgb = function (r, g, b) { return 'rgb(' + r + ',' + g + ',' + b + ')'; };
    function paint(mode) {
      return ' fill="' + (/F/.test(mode) ? fill : 'none') + '"' + (/S|D/.test(mode) ? ' stroke="' + stroke + '" stroke-width="' + lw + '"' : '');
    }
    function low(y) { bottom = Math.max(bottom, y); }
    var d = {
      internal: { pageSize: { getWidth: function () { return W; }, getHeight: function () { return H; } } },
      setFillColor: function (r, g, b) { fill = rgb(r, g, b); },
      setDrawColor: function (r, g, b) { stroke = rgb(r, g, b); },
      setTextColor: function (r, g, b) { color = rgb(r, g, b); },
      setLineWidth: function (w) { lw = w; },
      setLineDashPattern: function (p) { dash = p && p.length ? ' stroke-dasharray="' + p.join(' ') + '"' : ''; },
      setFont: function (f, style) { bold = style === 'bold'; },
      setFontSize: function (s) { size = s; },
      rect: function (x, y, w, h, mode) { d.roundedRect(x, y, w, h, 0, 0, mode); },
      roundedRect: function (x, y, w, h, rx, ry, mode) {
        if (h < H) low(y + h); // the page background does not count
        out.push('<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(Math.max(0, w)) + '" height="' + n(Math.max(0, h)) + '" rx="' + rx + '"' + paint(mode || 'S') + '/>');
      },
      circle: function (x, y, r, mode) { low(y + r); out.push('<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + r + '"' + paint(mode || 'S') + '/>'); },
      line: function (a, b, c, e) {
        low(Math.max(b, e));
        out.push('<line x1="' + n(a) + '" y1="' + n(b) + '" x2="' + n(c) + '" y2="' + n(e) + '" stroke="' + stroke + '" stroke-width="' + lw + '" stroke-linecap="square"' + dash + '/>');
      },
      triangle: function (a, b, c, e, f, g, mode) { out.push('<polygon points="' + [a, b, c, e, f, g].map(n).join(' ') + '"' + paint(mode || 'S') + '/>'); },
      addImage: function () {},
      getTextWidth: function (s) { pen.font = (bold ? 'bold ' : '') + '100px ' + FONT; return pen.measureText(s).width * size / 100; },
      splitTextToSize: function (s, max) {
        var lines = [], cur = '';
        String(s).split(' ').forEach(function (w) {
          var next = cur ? cur + ' ' + w : w;
          if (cur && d.getTextWidth(next) > max) { lines.push(cur); cur = w; } else cur = next;
        });
        lines.push(cur);
        return lines;
      },
      text: function (s, x, y, o) {
        o = o || {}; low(y);
        out.push('<text x="' + n(x) + '" y="' + n(y) + '" font-size="' + n(size) + '"' + (bold ? ' font-weight="700"' : '') + ' fill="' + color + '"' +
          (o.align === 'center' ? ' text-anchor="middle"' : o.align === 'right' ? ' text-anchor="end"' : '') +
          (o.charSpace ? ' letter-spacing="' + o.charSpace + '"' : '') +
          (o.angle ? ' transform="rotate(' + -o.angle + ' ' + n(x) + ' ' + n(y) + ')"' : '') + '>' + esc(s) + '</text>');
      },
      svg: function (label) {
        // starts at y=38: the PDF's logo area is left out, because the page already has a logo
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 38 ' + W + ' ' + Math.ceil(Math.min(H, bottom + 14) - 38) + '" font-family="' + FONT + '" role="img" aria-label="' + esc(label) + '">' + out.join('') + '</svg>';
      }
    };
    return d;
  }

  function num(v) { return Math.round(v).toLocaleString('en-US'); }
  function many(c, one) { return num(c) + ' ' + one + (c === 1 ? '' : 's'); }

  function draw() {
    var T = window.COZAINT_TCO, S = window.COZAINT_SOLUTION, box = document.getElementById('ixBuild');
    if (!box) return;
    if (!T || !S || !T.last || !T.last.r || document.getElementById('tcoChart').hidden) { box.hidden = true; return; }
    var s, doc = svgDoc();
    try { s = S.system(T); S.drawing(doc, T, null, String); } catch (e) { box.hidden = true; return; }
    box.hidden = false;
    document.getElementById('ixDrawing').innerHTML = doc.svg('Drawing of the MARCIA system for these numbers, front and back of the rack');
    var big = s.tier.list[0].s, lib = s.lib, photo = { Q24: 'photo-q24-library', Q40: 'photo-q40-base-module', Q80: 'photo-q80-base-module' }[lib.key];
    var cards = [
      ['photo-ref-server-' + big.u + 'u' + big.bays + '.jpg', many(s.servers, 'Tier-1 server'), (s.servers === 1 ? 'Runs the MARCIA software and keeps' : 'Together they run the MARCIA software and keep') + ' the newest ' + s.tierPct + '% of the video on disk.'],
      ['photo-hard-drive.jpg', many(s.tier.drives, 'hard drive'), s.hddTb + ' TB each, inside the Tier-1 ' + (s.servers === 1 ? 'server.' : 'servers.')],
      [photo + '.jpg', (lib.libs > 1 ? lib.libs + ' × ' : '') + 'Qualstar ' + lib.key + ' tape ' + (lib.libs > 1 ? 'libraries' : 'library'), many(lib.modules, 'module') + ' with ' + num(s.slots) + ' cartridge slots. Photo: Qualstar.'],
      ['photo-lto-drive.jpg', many(s.drives, s.gen + ' tape drive'), 'Write video to tape and read it back.'],
      ['photo-lto-cartridge.jpg', many(s.cartridges, 'Cozaint LTO cartridge'), s.ltoTb + ' TB each, holding all ' + num(s.tb) + ' TB of your video.'],
      ['drawing-marcia-software.png', 'MARCIA software', 'Moves video from disk to tape and keeps track of where every piece is.']
    ];
    document.getElementById('ixParts').innerHTML = cards.map(function (c) {
      return '<figure><img src="assets/solution/' + c[0] + '" alt="" width="720" height="440"><figcaption><b>' + esc(c[1]) + '</b>' + esc(c[2]) + '</figcaption></figure>';
    }).join('');
  }

  var timer, calc = document.getElementById('calculator');
  function later() { clearTimeout(timer); timer = setTimeout(draw, 120); }
  ['input', 'change'].forEach(function (ev) { calc.addEventListener(ev, later); });
  // prices load a moment after the page does; redraw when the totals change
  new MutationObserver(later).observe(document.getElementById('tcoTape'), { childList: true, characterData: true, subtree: true });
  document.addEventListener('cozaint:tco', later);
  later();
})();
