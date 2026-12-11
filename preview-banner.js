/* Yellow PREVIEW banner. Shows ONLY on the GitHub preview site (cozaintcorp.github.io),
   never on cozaint.com, so it is harmless if this file is uploaded to the live site.
   Update CHANGES for each new preview. */
(function () {
  if (location.hostname.indexOf('github.io') === -1) return;
  var TITLE = 'PREVIEW of the next website update (not on cozaint.com yet): on the storage calculator, the "Build Your Solution" button (was "Download PDF report") now makes the MARCIA solution PDF: 1) a drawing of the system built from the calculator numbers (Tier-1 servers holding the hard drives, the right-sized Qualstar library in one color), 2) the pricing, 3) a glossary with a picture of each part (no maker names except Qualstar and Cozaint). The note next to the button says what the customer gets. Very small systems (under 5 TB) now show a real result instead of 0 TB.';
  var CHANGES = [
    ['Storage calculator ("Build Your Solution" button under the results)', 'assessment.html']
  ];
  var base = location.pathname.replace(/[^\/]*$/, '');
  var d = document.createElement('div');
  d.setAttribute('role', 'note');
  d.style.cssText = 'position:relative;z-index:99999;background:#ffd84d;color:#1a1a1a;font:600 15px/1.5 Arial,sans-serif;' +
    'padding:10px 16px;text-align:center;border-bottom:3px solid #c9a400';
  var html = TITLE + '<br>Changed pages: ';
  html += CHANGES.map(function (c) {
    return '<a href="' + base + c[1] + '" style="color:#0f2e24;text-decoration:underline;margin:0 4px">' + c[0] + '</a>';
  }).join(' · ');
  d.innerHTML = html;
  document.body.insertBefore(d, document.body.firstChild);
})();
