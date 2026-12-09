/* NEWS CRAWL: scrolling announcement strip right under the site header, on every page.
   Once an END date is set below, it switches itself off automatically on that date (no one has to remove it).
   To change the message or the end date, edit the two lines below. */
(function () {
  var MESSAGE = 'Cozaint is now a Milestone Technology Partner!';
  var END = null; // CLOCK ON HOLD: no end date yet. Omar will say when to start the one-month clock
                  // (when the Hospitals webinar is added). Then set e.g. new Date(2027, 1, 15) = hidden from Feb 15, 2027.
  if (END && new Date() >= END) return;
  var item = '<span class="news-crawl-item">&#9733; ' + MESSAGE + '</span>';
  var copies = new Array(13).join(item); // 12 copies, so the loop is seamless on wide screens
  var d = document.createElement('div');
  d.className = 'news-crawl';
  d.setAttribute('role', 'marquee');
  d.setAttribute('aria-label', MESSAGE);
  d.innerHTML = '<div class="news-crawl-track" aria-hidden="true">' + copies + '</div>';
  var me = document.currentScript;
  var header = document.querySelector('.site-header');
  if (me && me.parentNode) me.parentNode.insertBefore(d, me);
  else if (header) header.insertAdjacentElement('afterend', d);
})();
