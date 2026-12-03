// MARCIA homepage — lightweight interactions
document.addEventListener('DOMContentLoaded', function () {
  var form = document.getElementById('assessment-form');
  if (form) {
    var LEAD_EMAIL = (window.COZAINT_LEAD && window.COZAINT_LEAD.email) || 'info@cozaint.com';
    // Where leads go is set in lead-config.js (the Google lead box address).
    var LEAD_ENDPOINT = (window.COZAINT_LEAD && window.COZAINT_LEAD.endpoint) || '';
    var status = document.getElementById('formStatus');
    var src = (new URLSearchParams(location.search).get('product') || 'assessment');
    document.getElementById('leadSource').value = 'assessment page (' + src + ')';
    function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
    function calcSummary() {
      var res = document.getElementById('calcResolution');
      var resText = res && res.options && res.selectedIndex >= 0 ? res.options[res.selectedIndex].text : '';
      return 'Customer: ' + val('calcCustomer') + '; Cameras: ' + val('calcCameras') + '; Resolution: ' + resText +
        '; FPS: ' + val('calcFps') + '; Retention days: ' + val('calcRetention');
    }
    function fallback(data) {
      var body = 'Name: ' + data.name + '\nEmail: ' + data.email + '\nPhone: ' + data.phone + '\nCompany: ' + data.company +
        '\nGoal: ' + data.improve + '\n' + data.calc;
      var href = 'mailto:' + LEAD_EMAIL + '?subject=' + encodeURIComponent('Assessment request') + '&body=' + encodeURIComponent(body);
      status.className = 'form-status err';
      status.innerHTML = 'We could not send that automatically. Please <a href="' + href + '">email us</a> or call 760-975-8000.';
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.className = 'form-status'; status.textContent = '';
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      document.getElementById('leadCalc').value = calcSummary();
      var data = {
        name: val('leadName').trim(), email: val('leadEmail').trim(), phone: val('leadPhone').trim(),
        company: val('company').trim(), improve: form.querySelector('#improve').selectedOptions[0].text,
        website: form.querySelector('[name=website]').value, source: val('leadSource'), calc: val('leadCalc')
      };
      var button = form.querySelector('button[type="submit"]');
      var originalText = button.textContent;
      button.textContent = 'Sending...';
      button.disabled = true;
      if (data.website) { form.reset(); button.textContent = originalText; button.disabled = false; return; }
      if (!LEAD_ENDPOINT || !window.COZAINT_LEAD.send) { fallback(data); button.textContent = originalText; button.disabled = false; return; }
      window.COZAINT_LEAD.send({
        form: 'assessment', name: data.name, email: data.email, phone: data.phone, company: data.company,
        interest: data.improve, message: '', calc: data.calc, source: data.source, website: data.website
      })
        .then(function () {
          status.className = 'form-status ok';
          status.textContent = 'Thank you. A Cozaint specialist will be in touch shortly.';
          form.reset();
          button.textContent = 'Request sent';
          setTimeout(function () { button.textContent = originalText; button.disabled = false; }, 4000);
        })
        .catch(function () {
          fallback(data);
          button.textContent = originalText;
          button.disabled = false;
        });
    });
  }

  // "Validate my savings" (calculator results): a short form that carries the calculator numbers.
  var vsModal = document.getElementById('vsModal');
  if (vsModal) {
    var vsForm = document.getElementById('vsForm'), vsStatus = document.getElementById('vsStatus');
    var vsSummaryText = '', vsOpener = null;
    var $ = function (id) { var e = document.getElementById(id); return e ? e : { value: '', textContent: '' }; };
    var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
    function buildSummary() {
      var T = window.COZAINT_TCO, l = T && T.last;
      if (!l || !l.r) return null;
      var r = l.r, b = T.scenarioB ? T.scenarioB() : l.b;
      var res = $('calcResolution'), resText = res.options && res.selectedIndex >= 0 ? res.options[res.selectedIndex].text : '';
      var lto = $('calcLto'), ltoText = lto.options && lto.selectedIndex >= 0 ? lto.options[lto.selectedIndex].text : '';
      var saving = r.hdd.total - r.tape.total;
      var rows = [
        ['Cameras', $('calcCameras').value], ['Resolution', resText], ['Frames per second', $('calcFps').value],
        ['Retention', Math.round(l.calc.retentionDays).toLocaleString('en-US') + ' days'], ['Motion', $('calcMotion').value + '%'],
        ['Bit rate per camera', $('rBitrate').textContent], ['LTO tape', ltoText], ['Total video stored', $('rTotalTb').textContent],
        ['Years of ownership', String(r.years)],
        ['Cozaint MARCIA', money(r.tape.total)], ['Hard drive system (average)', money(r.hdd.total)], ['Cloud (average)', money(r.cloud.total)],
        ['Scenario A (same retention)', saving > 0 ? 'saves ' + money(saving) + ' (' + Math.round(saving / r.hdd.total * 100) + '%)' : 'hard drives cost ' + money(-saving) + ' less'],
        ['Scenario B (same budget)', b ? (b.capped ? '20 years or more' : Math.round(b.days).toLocaleString('en-US') + ' days') + ' of video for about ' + money(b.budget) : 'not available at this size']
      ];
      var cust = $('calcCustomer').value.trim();
      if (cust) rows.unshift(['Customer name', cust]);
      return rows;
    }
    function openVs(e) {
      vsOpener = e && e.currentTarget;
      var rows = buildSummary(), box = document.getElementById('vsSummary');
      box.textContent = '';
      if (!rows) {
        box.textContent = 'Enter your cameras and retention in the calculator first, then click Validate my savings.';
        vsSummaryText = '';
      } else {
        var dl = document.createElement('dl');
        rows.forEach(function (rw) {
          var dt = document.createElement('dt'); dt.textContent = rw[0];
          var dd = document.createElement('dd'); dd.textContent = rw[1];
          dl.appendChild(dt); dl.appendChild(dd);
        });
        box.appendChild(dl);
        vsSummaryText = rows.map(function (rw) { return rw[0] + ': ' + rw[1]; }).join('; ');
      }
      if (!$('vsOrg').value && $('calcCustomer').value) document.getElementById('vsOrg').value = $('calcCustomer').value.trim();
      vsStatus.className = 'form-status'; vsStatus.textContent = '';
      vsModal.hidden = false;
      document.body.classList.add('vs-open');
      setTimeout(function () { document.getElementById('vsName').focus(); }, 30);
    }
    function closeVs() {
      vsModal.hidden = true;
      document.body.classList.remove('vs-open');
      if (vsOpener && vsOpener.focus) vsOpener.focus();
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-validate]'), function (b) { b.addEventListener('click', openVs); });
    vsModal.addEventListener('click', function (e) { if (e.target === vsModal || (e.target.closest && e.target.closest('[data-vs-close]'))) closeVs(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !vsModal.hidden) closeVs(); });
    vsForm.addEventListener('submit', function (e) {
      e.preventDefault();
      vsStatus.className = 'form-status'; vsStatus.textContent = '';
      if (!vsForm.checkValidity()) { vsForm.reportValidity(); return; }
      if (!vsSummaryText) { vsStatus.className = 'form-status err'; vsStatus.textContent = 'Please fill in the calculator first.'; return; }
      var trap = vsForm.querySelector('[name=website]').value;
      if (trap) { vsForm.reset(); closeVs(); return; }
      var d = {
        form: 'savings-validation', name: $('vsName').value.trim(), email: $('vsEmail').value.trim(), phone: '',
        company: $('vsOrg').value.trim(), interest: 'Savings validation',
        message: 'Savings validation request from the storage calculator.', calc: vsSummaryText,
        source: 'calculator results (Validate my savings)', website: trap
      };
      var btn = vsForm.querySelector('button[type=submit]'), label = btn.textContent;
      var LEAD = window.COZAINT_LEAD || {};
      function fallback() {
        var body = 'Name: ' + d.name + '\nEmail: ' + d.email + '\nOrganization: ' + d.company + '\n\n' + vsSummaryText.split('; ').join('\n');
        vsStatus.className = 'form-status err';
        vsStatus.innerHTML = 'We could not send that automatically. Please <a href="mailto:' + (LEAD.email || 'info@cozaint.com') +
          '?subject=' + encodeURIComponent('Savings validation') + '&body=' + encodeURIComponent(body) + '">email us your numbers</a>.';
      }
      if (!LEAD.endpoint || !LEAD.send) { fallback(); return; }
      btn.textContent = 'Sending...'; btn.disabled = true;
      LEAD.send(d).then(function () {
        if (window.cozTrack) window.cozTrack('savings_validation_requested');
        vsStatus.className = 'form-status ok';
        vsStatus.textContent = 'Thank you. A Cozaint storage specialist will review your numbers and be in touch.';
        btn.textContent = 'Request sent';
        setTimeout(function () { btn.textContent = label; btn.disabled = false; }, 4000);
      }).catch(function () { fallback(); btn.textContent = label; btn.disabled = false; });
    });
  }

  // Hero: big centered play button starts the narrated video.
  // Mute button toggles sound. Video shows a replay control at the end.
  // Uses two video elements swapped on replay, since this file has proven
  // unreliable when seeking the same element back to time 0 in-browser.
  var videoA = document.getElementById('heroVideo');
  var videoB = document.getElementById('heroVideoAlt');
  var playBig = document.getElementById('heroPlayBig');
  var muteBtn = document.getElementById('heroMuteBtn');

  if (videoA && videoB && muteBtn) {
    var current = videoA;
    var other = videoB;
    var NEAR_END = 0.5;

    function isNearEnd(v) {
      return v.duration && v.currentTime >= v.duration - NEAR_END;
    }

    function showPlayIcon() {
      playBig.textContent = '▶';
      playBig.classList.remove('is-playing');
    }
    function showReplayIcon() {
      playBig.textContent = '↻';
      playBig.classList.remove('is-playing');
    }
    function showPlayingState() {
      playBig.textContent = '▶';
      playBig.classList.add('is-playing');
    }

    current.addEventListener('timeupdate', function () {
      if (isNearEnd(current) && !current.paused) {
        current.pause();
        showReplayIcon();
      }
    });

    playBig.addEventListener('click', function () {
      if (current.paused && isNearEnd(current)) {
        // Swap to the other (fresh, already-at-0) video element.
        current.style.display = 'none';
        other.style.display = '';
        other.muted = current.muted;
        var prev = current;
        current = other;
        other = prev;
        current.currentTime = 0;
        current.play();
        current.addEventListener('timeupdate', function onTime() {
          if (isNearEnd(current) && !current.paused) {
            current.pause();
            showReplayIcon();
          }
        });
      } else if (current.paused) {
        current.play();
      } else {
        current.pause();
      }
    });

    current.addEventListener('play', showPlayingState);
    current.addEventListener('pause', function () {
      if (!isNearEnd(current)) { showPlayIcon(); }
    });

    muteBtn.addEventListener('click', function () {
      var muted = !current.muted;
      videoA.muted = muted;
      videoB.muted = muted;
      muteBtn.textContent = muted ? '🔇' : '🔊';
    });
  }
});
