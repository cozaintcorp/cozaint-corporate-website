/* Microsoft Clarity named events (Operation FIRST SALE, December 2026).
   Clarity runs only on cozaint.com, so on the GitHub preview these calls do nothing
   except write a line to the browser console for testing.
   Uses Clarity's documented Events API: window.clarity("event", "<name>").

   Event names (they appear in Clarity under Filters > Smart events and on the Dashboard):
     calculator_used               visitor changed a number in the storage calculator (once per visit to the page)
     pdf_report_downloaded         "Download solution" clicked (was "Download PDF report")
     savings_validation_requested  "Validate my savings" form sent
     project_submitted             "Submit a Project for Review" form sent
     book_meeting_clicked          any "Book a meeting with Jay" button clicked
     webinar_button_clicked        home page "View industry-specific webinars" button clicked
     footer_webinar_clicked        footer "View webinars" link clicked (pages that load this file)
     crawl_milestone_clicked       news banner: Milestone announcement clicked (pages that load this file)
     crawl_patent_clicked          news banner: patent announcement clicked (pages that load this file)
     webinar_<industry>_clicked    a questionnaire/webinar button on the Webinars page clicked
   Any link or button with data-track="<name>" sends that event when clicked. */
(function () {
  var sent = {};
  window.cozTrack = function (name, once) {
    if (!name || (once && sent[name])) return;
    sent[name] = true;
    try {
      if (typeof window.clarity === 'function') window.clarity('event', name);
      if (location.hostname.indexOf('github.io') !== -1 && window.console) console.info('[Clarity event] ' + name);
    } catch (e) { /* never let counting break the page */ }
  };
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-track]') : null;
    if (t) window.cozTrack(t.getAttribute('data-track'));
  }, true);
  // Calculator used: the first time the visitor changes any calculator field on this page.
  document.addEventListener('DOMContentLoaded', function () {
    var card = document.querySelector('#calculator .calc-card');
    if (!card) return;
    var fire = function (e) { if (e.isTrusted !== false) window.cozTrack('calculator_used', true); };
    card.addEventListener('input', fire);
    card.addEventListener('change', fire);
  });
})();
