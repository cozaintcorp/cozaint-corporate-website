/* Yellow PREVIEW banner. Shows ONLY on the GitHub preview site (cozaintcorp.github.io),
   never on cozaint.com, so it is harmless if this file is uploaded to the live site.
   Update CHANGES for each new preview. */
(function () {
  if (location.hostname.indexOf('github.io') === -1) return;
  var TITLE = 'PREVIEW of the next website update (not on cozaint.com yet). December 30: new menu, new home page headline, new MARCIA page, product logos moved, three new pages, a privacy page and a redesigned MARCIA eBook.';
  var CHANGES = [
    ['Home', 'index.html'], ['MARCIA', 'marcia.html'], ['Which one do I need?', 'choose.html'], ['Proof', 'proof.html'],
    ['How we protect your video', 'protect.html'], ['Privacy', 'privacy.html'], ['Intersec', 'intersec/index.html'],
    ['MARCIA eBook', 'assets/marcia-ebook.pdf'], ['ALICE1', 'alice1.html'], ['askALICE', 'askalice.html'], ['BOBBY', 'bobby.html'], ['BOBBY Tower', 'bobbytower.html'], ['BOBBY-W', 'bobbyw.html'], ['BOBBY-M', 'bobbym.html'],
    ['FAQs', 'faq.html'], ['Downloads', 'downloads.html'], ['About', 'about.html'], ['Testimonials', 'testimonials.html']
  ];
  var base = location.pathname.replace(/[^\/]*$/, '').replace(/\/intersec\/$/, '/');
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
