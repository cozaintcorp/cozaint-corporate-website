/* Yellow PREVIEW banner. Shows ONLY on the GitHub preview site (cozaintcorp.github.io),
   never on cozaint.com, so it is harmless if this file is uploaded to the live site.
   Update CHANGES for each new preview. */
(function () {
  if (location.hostname.indexOf('github.io') === -1) return;
  var TITLE = 'PREVIEW of the December 9, 2026 website update: new Webinars page, "View industry-specific webinars" button and "Cozaint is now a Milestone Technology Partner!" news crawl on every page, "View webinars" link in every page footer, and a "Company news" button on the About page (news page says Coming soon). Not on cozaint.com yet.';
  var CHANGES = [
    ['Every page (Milestone Technology Partner news crawl under the header); Home ("View industry-specific webinars" button next to Book a meeting with Jay)', 'index.html'],
    ['About ("Company news" button under the award picture)', 'about.html'],
    ['Company news (new page, Coming soon)', 'news.html'],
    ['Webinars (new page; reached from "View webinars" at the bottom of every page)', 'webinars.html']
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
