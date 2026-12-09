/* NEWS CRAWL: scrolling announcement strip right under the site header, on every page.
   It switches itself off automatically on the END date below (no one has to remove it).
   To change the message or the end date, edit the two lines below. */
(function () {
  var MESSAGE = 'Cozaint is now a Milestone Technology Partner!';
  var END = new Date(2027, 0, 9); // shows through January 8, 2027; hidden from January 9, 2027 on
  if (new Date() >= END) return;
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
