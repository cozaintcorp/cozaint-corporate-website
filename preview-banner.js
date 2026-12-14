/* Yellow PREVIEW banner. Shows ONLY on the GitHub preview site (cozaintcorp.github.io),
   never on cozaint.com, so it is harmless if this file is uploaded to the live site.
   Update CHANGES for each new preview. */
(function () {
  if (location.hostname.indexOf('github.io') === -1) return;
  var TITLE = 'PREVIEW of the next website update (not on cozaint.com yet). Storage calculator: the "Build Your Solution" button makes the MARCIA solution PDF (system drawing, pricing, glossary). Dec 11: 1) new Cozaint MSRP price list of December 10, 2026 (LTO-10 30 TB cartridge $699; lower media renewal prices; optional annual software updates from year 2); 2) the MARCIA price list now prices exactly the equipment in the drawing (Tier-1 servers, RAID cards and 12 TB drives at market price, no disk enclosure); 3) smallest library is now the Qualstar Q24 (no Q8); LTO-8/9 drives half-height, LTO-10 full-height; 4) very small systems use a smaller RAID group (4 drives or more); 5) glossary shows a picture of an LTO tape drive; 6) no hard drive maker names on the calculator page. Dec 12: 7) calculator opens on LTO-9; the LTO-10 40 TB cartridge is shown at an estimated price and included in the total, with a note to ask for a quote. Downloads page (Dec 14): 8) Jay\'s new eBook "Hollywood Comes to Video Surveillance, 2027 Edition" in the MARCIA list; 9) NEW: the A&E (Architectural & Engineering) Design Guide v7.0 "Designing Enterprise Video Surveillance Storage Infrastructure", first item under Technical resources.';
  var CHANGES = [
    ['Storage calculator ("Build Your Solution" button under the results)', 'assessment.html'],
    ['Downloads (new Hollywood eBook and A&E Design Guide)', 'downloads.html']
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
