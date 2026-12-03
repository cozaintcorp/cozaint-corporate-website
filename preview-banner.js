/* Yellow PREVIEW banner. Shows ONLY on the GitHub preview site (cozaintcorp.github.io),
   never on cozaint.com, so it is harmless if this file is uploaded to the live site.
   Update CHANGES for each new preview. */
(function () {
  if (location.hostname.indexOf('github.io') === -1) return;
  var TITLE = 'PREVIEW of the December 3, 2026 website update (Operation FIRST SALE: Book a meeting with Jay, Submit a Project for Review, Validate my savings, Scenario B, visitor counting) and the Airports questionnaire button. Not on cozaint.com yet.';
  var CHANGES = [
    ['Home (Book a meeting with Jay)', 'index.html'],
    ['Partners (Submit a Project for Review form)', 'partners.html#project-review'],
    ['Calculator (Scenario B, Validate my savings, Book a meeting; also in the PDF report)', 'assessment.html#calculator'],
    ['Airports (Book a meeting with Jay; gold questionnaire button: works once the Airports questionnaire is published in ScoreApp)', 'airports.html'],
    ['Banks (Book a meeting with Jay)', 'banks.html'],
    ['Casinos (Book a meeting with Jay)', 'casinos.html']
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
