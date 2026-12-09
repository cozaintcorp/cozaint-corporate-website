/* NEWS CRAWL: scrolling announcement strip right under the site header, on every page.
   A fixed label on the left tells visitors to click an announcement; each announcement opens its
   press release (from the News page) in a new tab.
   Once an END date is set below, it switches itself off automatically on that date (no one has to remove it).
   To change the announcements or the end date, edit the lines below. */
(function () {
  var LABEL = 'Click an announcement to see the press release';
  var ITEMS = [
    { text: 'Cozaint is now a Milestone Technology Partner!', href: 'assets/news/2026-09-14-cozaint-marcia-milestone-xprotect.pdf', track: 'crawl_milestone_clicked' },
    { text: 'Patent awarded to Cozaint’s MARCIA architecture', href: 'assets/news/2026-10-07-cozaint-marcia-patent.pdf', track: 'crawl_patent_clicked' }
  ];
  var END = null; // CLOCK ON HOLD: no end date yet. Omar will say when to start the one-month clock
                  // (when the Hospitals webinar is added). Then set e.g. new Date(2027, 1, 15) = hidden from Feb 15, 2027.
  if (END && new Date() >= END) return;

  function link(it, hidden) {
    return '<a class="news-crawl-item" href="' + it.href + '" target="_blank" rel="noopener" data-track="' + it.track + '"' +
      (hidden ? ' tabindex="-1" aria-hidden="true"' : '') + '>' + it.text + '</a>';
  }
  var dot = '<span class="news-crawl-dot" aria-hidden="true">&#9679;</span>';
  function set(hidden) { return ITEMS.map(function (it) { return link(it, hidden) + dot; }).join(''); }
  // First set is readable by screen readers and keyboard; the repeats only make the loop seamless.
  var track = set(false);
  for (var i = 1; i < 8; i++) track += set(true); // 8 sets in total (an even number, so the loop is seamless)

  var d = document.createElement('div');
  d.className = 'news-crawl';
  d.setAttribute('role', 'region');
  d.setAttribute('aria-label', 'Company announcements');
  d.innerHTML = '<div class="news-crawl-label">' + LABEL + '</div>' +
    '<div class="news-crawl-view"><div class="news-crawl-track">' + track + '</div></div>';
  var me = document.currentScript;
  var header = document.querySelector('.site-header');
  if (me && me.parentNode) me.parentNode.insertBefore(d, me);
  else if (header) header.insertAdjacentElement('afterend', d);
})();
