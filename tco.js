// Cozaint storage cost comparison: Cozaint MARCIA (LTO tape) vs. the average complete hard drive surveillance system vs. cloud
// Prices come from hard-drive-data-app/prices.json, refreshed monthly.
// It tries the GitHub copy first (so monthly updates reach cozaint.com
// without a new upload), then the copy that sits next to this page.

(function () {
  var SOURCES = [
    'https://cozaintcorp.github.io/cozaint-corporate-website/hard-drive-data-app/prices.json',
    'hard-drive-data-app/prices.json'
  ];
  var HOURS_PER_YEAR = 24 * 365;

  var prices = null;
  var lastCalc = null;

  function money(n) {
    if (!isFinite(n)) return '—';
    var r = Math.round(n);
    return (r < 0 ? '−$' : '$') + Math.abs(r).toLocaleString('en-US');
  }
  function money2(n) {
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function yrs(n) { return n + (n === 1 ? ' year' : ' years'); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function el(id) { return document.getElementById(id); }

  // A price file is used only if every number the comparison needs works out.
  function usable(data) {
    if (!data || data.schema_version !== 2 || !data.cozaint_hardware || !data.surveillance_systems || !data.cloud_providers || !data.tier1) return false;
    var keep = prices;
    try {
      prices = data;
      var ok = true;
      [12, 18, 30, 40].forEach(function (gen) {
        var r = compute({ totalTb: 500, ltoCapacity: gen, cartridges: 1, tapeDrives: 2, retentionDays: 365 }, 5);
        [r.tape, r.hdd, r.cloud].forEach(function (part) {
          if (!(isFinite(part.total) && part.total > 0)) ok = false;
          part.lines.forEach(function (l) { if (!isFinite(l.amount) || /NaN|undefined/.test(l.detail)) ok = false; });
        });
      });
      return ok;
    } catch (e) {
      return false;
    } finally {
      prices = keep;
    }
  }

  function loadPrices(i) {
    if (i >= SOURCES.length) { showError(); return; }
    if (!window.fetch) { showError(); return; }
    // Give up on a slow source after 6 seconds and try the next one.
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : null;
    fetch(SOURCES[i], ctrl ? { cache: 'no-cache', signal: ctrl.signal } : { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        if (timer) clearTimeout(timer);
        if (!usable(data)) throw new Error('bad data');
        prices = data;
        fillHdd();
        render();
      })
      .catch(function () {
        if (timer) clearTimeout(timer);
        loadPrices(i + 1);
      });
  }

  function showError() {
    var box = el('tcoBox');
    if (box) box.classList.add('tco-unavailable');
    var msg = el('tcoStatus');
    if (msg) msg.textContent = 'Current prices could not be loaded. Please try again later.';
  }

  // ---------- Hard drive assumptions (visitor can change them) ----------
  var userHdd = {}; // capacity_tb, price_usd, mtbf_hours, sys_per_tb typed by the visitor
  function mtbfSurvey() {
    var s = prices.hdd && prices.hdd.mtbf_survey;
    return (s && Array.isArray(s.drives) ? s.drives : []).filter(function (x) { return x && x.mtbf_hours > 0; });
  }
  function mtbfIndustry() {
    var l = mtbfSurvey();
    if (!l.length) return prices.hdd.manufacturer_mtbf_hours || 2500000;
    return l.reduce(function (t, x) { return t + x.mtbf_hours; }, 0) / l.length;
  }
  function hddCapacity() { return userHdd.capacity_tb > 0 ? userHdd.capacity_tb : prices.hdd.capacity_tb; }
  function hddPrice() { return userHdd.price_usd > 0 ? userHdd.price_usd : prices.hdd.price_usd; }
  function hddMtbf() { return userHdd.mtbf_hours > 0 ? userHdd.mtbf_hours : mtbfIndustry(); }
  // Annual failure rate from MTBF: 1 - e^(-hours in a year / MTBF)
  function hddAfr() { return 1 - Math.exp(-HOURS_PER_YEAR / hddMtbf()); }
  function sysPerTb() { return userHdd.sys_per_tb > 0 ? userHdd.sys_per_tb : avgPerRawTb(); }
  function hddChanged() {
    return {
      capacity: userHdd.capacity_tb > 0 && userHdd.capacity_tb !== prices.hdd.capacity_tb,
      price: userHdd.price_usd > 0 && userHdd.price_usd !== prices.hdd.price_usd,
      mtbf: userHdd.mtbf_hours > 0 && Math.round(userHdd.mtbf_hours) !== Math.round(mtbfIndustry()),
      sys: userHdd.sys_per_tb > 0 && Math.abs(userHdd.sys_per_tb - avgPerRawTb()) >= 0.005
    };
  }

  // A RAID 6 disk system holding `tb` terabytes: drives, enclosures, servers, power.
  function diskSystem(tb, years) {
    var p = prices;
    if (tb <= 0) return { tb: 0, rawTb: 0, drives: 0, enclosures: 0, servers: 0, replacements: 0, refreshes: 0, refreshDrives: 0, watts: 0 };
    var rawTb = tb / p.raid.usable_fraction;
    var g = p.raid.group_size;
    var drives = Math.ceil(Math.ceil(rawTb / hddCapacity()) / g) * g;
    var enclosures = Math.ceil(drives / p.disk_enclosure.bays);
    var servers = Math.max(1, Math.ceil(enclosures / p.server.enclosures_per_server));
    // Random failures during service: annualized failure rate x drives x years.
    var replacements = Math.ceil(drives * hddAfr() * years);
    // Wear-out: every drive is replaced when it reaches its service life, if the
    // system keeps running past that point (e.g. life 5: replaced at years 5, 10, 15).
    var refreshes = Math.max(0, Math.ceil(years / serviceLife()) - 1);
    var watts = drives * p.hdd.watts + enclosures * p.disk_enclosure.watts + servers * p.server.watts;
    return { tb: tb, rawTb: rawTb, drives: drives, enclosures: enclosures, servers: servers, replacements: replacements,
      refreshes: refreshes, refreshDrives: drives * refreshes, watts: watts };
  }

  function tapeLife() {
    var l = prices.lto && prices.lto.archival_life_years;
    return typeof l === 'number' && l >= 1 ? l : 30;
  }

  function serviceLife() {
    var l = prices.hdd.service_life_years;
    return typeof l === 'number' && l >= 1 ? l : 5;
  }

  // "at the end of year 5" / "at years 5 and 10" / "at years 5, 10 and 15"
  function refreshYears(n) {
    var life = serviceLife(), list = [];
    for (var i = 1; i <= n; i++) list.push(i * life);
    if (list.length === 1) return 'at the end of year ' + list[0];
    return 'at years ' + list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  }

  function wearOutLine(sys, drivePrice, years) {
    var life = serviceLife();
    var detail = sys.refreshes > 0
      ? num(sys.drives) + ' drives × ' + sys.refreshes + (sys.refreshes === 1 ? ' replacement' : ' replacements') + ' × ' + money2(drivePrice) +
        '. Every drive reaches its ' + life + '-year rated life and is replaced ' + refreshYears(sys.refreshes)
      : 'None within ' + yrs(years) + '. Drives are rated for ' + life + ' years of 24/7 use; keep the video longer and every drive must be replaced';
    return line('Replacement drives: worn out **', detail, sys.refreshDrives * drivePrice);
  }

  function powerCost(watts, years) {
    var p = prices;
    var kwh = watts * p.cooling.pue * HOURS_PER_YEAR * years / 1000;
    return { kw: watts * p.cooling.pue / 1000, kwh: kwh, cost: kwh * p.electricity.usd_per_kwh };
  }

  function line(label, detail, amount) { return { label: label, detail: detail, amount: amount }; }

  function sum(lines) {
    return lines.reduce(function (t, l) { return t + l.amount; }, 0);
  }

  function link(url, text) {
    return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(text) + '</a>' : esc(text);
  }

  // ---------- Cozaint prices (MSRP from the MARCIA price list) ----------
  function cozCartridgePrice(gen) {
    var m = prices.lto.cozaint_cartridge_prices_usd;
    if (quoteOnly(gen)) return 0;
    if (m && m[gen] > 0) return m[gen];
    return (prices.lto[gen] || prices.lto['18']).price_usd;
  }
  // Cartridges sold by quote only (LTO-10 40 TB on the December 10, 2026 price list): shown "By quote", left out of the total.
  function quoteOnly(gen) {
    var q = prices.lto.cozaint_cartridge_quote_only;
    return Array.isArray(q) && q.indexOf(String(gen)) >= 0;
  }
  // Cartridges shown at an estimated price (LTO-10 40 TB, per Jay 2026-12-12): included in the total, with a note.
  function estimatedPrice(gen) {
    var q = prices.lto.cozaint_cartridge_estimated;
    return Array.isArray(q) && q.indexOf(String(gen)) >= 0;
  }
  function softwareUpdates() {
    var s = prices.cozaint_software;
    return s && s.annual_updates_usd > 0 ? s.annual_updates_usd : 0;
  }
  // MARCIA Tier-1 equipment at market price: the servers, RAID cards and drives in the customer's drawing.
  function tier1() { return prices.tier1; }
  function tierDrivePrice() { return tier1().hdd.price_usd; }
  function renewalPrice(gen) {
    var s = prices.cozaint_services;
    return s && s.media_renewal_usd && s.media_renewal_usd[gen] > 0 ? s.media_renewal_usd[gen] : 0;
  }
  // Cozaint price of the Qualstar library picked for the drawing (report-solution.js): Q24 = LIB24,
  // Q40 = LIB40 + EXP40 modules, Q80 = LIB80 + EXP80 modules; one base per library.
  function cozLibraryFor(pick) {
    var slots = pick.L.slots, lib = null;
    (prices.cozaint_hardware.libraries || []).forEach(function (x) { if (x.slots === slots) lib = x; });
    if (!lib) throw new Error('no Cozaint library with ' + slots + ' slots');
    var exp = pick.modules - pick.libs;
    if (exp > 0 && !lib.expansion) throw new Error('library has no expansion module');
    return { lib: lib, libs: pick.libs, exp: exp, slots: pick.modules * slots,
      cost: pick.libs * lib.price_usd + exp * (exp > 0 ? lib.expansion.price_usd : 0) };
  }
  // Older pricing (kept for reference): cheapest Cozaint library set-up with enough slots for this tape generation.
  function cozLibrary(slots, gen) {
    var best = null;
    (prices.cozaint_hardware.libraries || []).forEach(function (lib) {
      if (lib.lto_generations && lib.lto_generations.indexOf(gen) < 0) return;
      var exp = 0;
      if (slots > lib.slots) {
        if (!lib.expansion) return;
        exp = Math.ceil((slots - lib.slots) / lib.expansion.slots);
      }
      var cost = lib.price_usd + exp * (lib.expansion ? lib.expansion.price_usd : 0);
      if (!best || cost < best.cost) best = { lib: lib, exp: exp, cost: cost, slots: lib.slots + exp * (lib.expansion ? lib.expansion.slots : 0) };
    });
    return best;
  }
  function cozDrive(gen) {
    var d = prices.cozaint_hardware.drives;
    return d[gen] || d['18'];
  }
  function renewalCount(cartridges, retentionDays, years) {
    var days = years * 365;
    if (!(retentionDays > 0) || days <= retentionDays) return 0;
    return Math.ceil(cartridges * (days - retentionDays) / retentionDays);
  }

  // ---------- Average complete video surveillance storage system ----------
  function systemsList() {
    var s = prices.surveillance_systems;
    return (s && Array.isArray(s.systems) ? s.systems : []).filter(function (x) { return x && x.price_usd > 0 && x.raw_tb > 0; });
  }
  function avgPerRawTb() {
    var list = systemsList();
    if (!list.length) return NaN;
    return list.reduce(function (t, x) { return t + x.price_usd / x.raw_tb; }, 0) / list.length;
  }
  // Volume price breaks for larger systems, by TB of raw disk (set by Cozaint).
  function priceBreakTiers() {
    var v = prices.surveillance_systems && prices.surveillance_systems.volume_price_breaks;
    return v && Array.isArray(v.tiers) ? v.tiers : [];
  }
  function tbLabel(t) { return t >= 1000 ? num(t / 1000) + ' PB' : num(t) + ' TB'; }
  function tierRange(i) {
    var tiers = priceBreakTiers(), from = i > 0 ? tiers[i - 1].up_to_tb : 0, to = tiers[i].up_to_tb;
    return to == null ? 'over ' + tbLabel(from) : (from === 0 ? 'up to ' : tbLabel(from) + ' to ') + tbLabel(to);
  }
  function priceBreak(rawTb) {
    var tiers = priceBreakTiers();
    for (var i = 0; i < tiers.length; i++) {
      if (tiers[i].up_to_tb == null || rawTb <= tiers[i].up_to_tb) return { tier: i + 1, discount: tiers[i].discount || 0, range: tierRange(i) };
    }
    return { tier: 0, discount: 0, range: '' };
  }

  // ---------- Cloud: Wasabi (cloud section) plus the other providers ----------
  // Monthly cost of storing `tb` with stepped prices [{up_to_tb, usd_per_tb_month}].
  function steppedMonthly(tiers, tb) {
    var left = tb, from = 0, cost = 0;
    for (var i = 0; i < tiers.length && left > 0; i++) {
      var top = tiers[i].up_to_tb == null ? Infinity : tiers[i].up_to_tb;
      var amt = Math.min(left, top - from);
      cost += amt * tiers[i].usd_per_tb_month;
      left -= amt; from = top;
    }
    return cost;
  }
  function cloudProviders() {
    var list = [{ name: 'Wasabi', tiers: [{ up_to_tb: null, usd_per_tb_month: prices.cloud.usd_per_tb_month }],
      source_url: prices.cloud.source_url, source_name: prices.cloud.source_name, company_url: prices.cloud.company_url, region: 'pay as you go' }];
    var c = prices.cloud_providers;
    (c && Array.isArray(c.providers) ? c.providers : []).forEach(function (x) {
      if (x && Array.isArray(x.tiers) && x.tiers.length && x.tiers.every(function (t) { return t.usd_per_tb_month > 0; })) list.push(x);
    });
    return list;
  }
  // Average price per TB per month across providers, for this amount of video.
  function cloudAvgPerTb(tb) {
    var list = cloudProviders();
    var per = list.map(function (x) { return tb > 0 ? steppedMonthly(x.tiers, tb) / tb : x.tiers[0].usd_per_tb_month; });
    return { list: list, per: per, perTb: per.reduce(function (a, b) { return a + b; }, 0) / list.length };
  }

  function compute(calc, years) {
    var p = prices;
    var tb = calc.totalTb;
    var gen = String(calc.ltoCapacity);
    var drivePrice = hddPrice();

    // ---------- Average complete hard drive surveillance system ----------
    var d = diskSystem(tb, years);
    var dPow = powerCost(d.watts, years);
    var avg = sysPerTb();
    var nSys = systemsList().length;
    var brk = priceBreak(d.rawTb);
    var eff = avg * (1 - brk.discount);
    var hddLines = [
      line('Complete surveillance storage system ****', num(tb) + ' TB of video needs ' + num(d.rawTb) + ' TB of raw disk (RAID 6) × ' + money2(avg) +
        ' per TB' + (hddChanged().sys ? ' (entered)' : ', the average price of ' + nSys + ' complete video surveillance storage systems') +
        (brk.discount > 0 ? ', less a volume price break of ' + Math.round(brk.discount * 100) + '% for a system ' + brk.range + ' (' + money2(eff) + ' per TB)' : ''),
        d.rawTb * eff),
      line('Replacement drives: failures **', 'Included: assumed covered by the system warranty', 0),
      wearOutLine(d, drivePrice, years),
      line('Power and cooling', 'About ' + dPow.kw.toFixed(1) + ' kW around the clock for ' + yrs(years) + ' at ' + (p.electricity.usd_per_kwh * 100).toFixed(2) + '¢ per kWh, cooling included',
        dPow.cost)
    ];

    // ---------- Cozaint MARCIA (LTO tape with a 10% disk tier) ----------
    // The equipment comes from the same sizing as the customer's system drawing (report-solution.js),
    // so the price list and the drawing always show the same servers, drives, cards and library.
    var SOL = window.COZAINT_SOLUTION;
    if (!SOL || !SOL.size) throw new Error('report-solution.js not loaded');
    var cartPrice = cozCartridgePrice(gen), byQuote = quoteOnly(gen), estimated = !byQuote && estimatedPrice(gen);
    var cartridges = tb > 0 ? Math.ceil(tb / calc.ltoCapacity) : 0;
    var nDrives = calc.tapeDrives;
    var tierPct = Math.round(p.tape_system.disk_tier_fraction * 100);
    var tierTb = tb * p.tape_system.disk_tier_fraction;
    var z = SOL.size(cartridges, nDrives, calc.ltoCapacity, tierTb);
    nDrives = z.drives;
    var lib = cozLibraryFor(z.lib);
    var drv = cozDrive(gen);
    var hw = p.cozaint_hardware, T1 = tier1();
    var hbas = z.hbas;
    var renewals = renewalCount(cartridges, calc.retentionDays, years);
    var renew = renewalPrice(gen);
    var tDrives = z.tier.drives, tPrice = tierDrivePrice();
    var tServers = z.tier.list.map(function (x) { return T1.servers[String(x.s.u)]; });
    var serverCost = tServers.reduce(function (a, x) { return a + x.price_usd; }, 0);
    var serverWatts = tServers.reduce(function (a, x) { return a + x.watts; }, 0);
    var tReplace = Math.ceil(tDrives * hddAfr() * years);
    var tRefreshes = Math.max(0, Math.ceil(years / serviceLife()) - 1);
    var tWatts = tDrives * T1.hdd.watts + serverWatts + p.tape_library.watts_per_library * z.lib.libs;
    var tPow = powerCost(tWatts, years);
    var marcia = p.cozaint_software && p.cozaint_software.marcia_base_usd > 0 ? p.cozaint_software.marcia_base_usd : 0;
    var upd = softwareUpdates(), updYears = Math.max(0, years - 1);
    var renewDetail;
    if (renewals > 0) {
      var times = Math.round((years * 365 - calc.retentionDays) / calc.retentionDays * 10) / 10;
      renewDetail = num(renewals) + ' renewals × ' + money2(renew) + '. The ' + num(cartridges) + ' cartridges fill up after ' + num(calc.retentionDays) +
        ' days; after that each is erased and reused about ' + times + (times === 1 ? ' time' : ' times') + ' over ' + yrs(years);
    } else {
      renewDetail = 'None. Video is kept ' + num(calc.retentionDays) + ' days, so no cartridge is reused within ' + yrs(years) + ' (' + money2(renew) + ' per cartridge when it is)';
    }
    // "1 × 4U server with 24 drive bays ($9,494.00) and 1 × 2U ..."
    var mix = {}, order = [];
    z.tier.list.forEach(function (x) { var k = x.s.u; if (!mix[k]) { mix[k] = 0; order.push(k); } mix[k]++; });
    var serverText = order.map(function (k) { return mix[k] + ' × ' + k + 'U with ' + T1.servers[String(k)].bays + ' drive bays (' + money2(T1.servers[String(k)].price_usd) + ')'; }).join(' + ');
    var libText = (lib.libs > 1 ? lib.libs + ' × ' : '') + (lib.libs > 1 ? lib.lib.name.replace(/library$/, 'libraries') : lib.lib.name) + ' (' + lib.lib.sku + ')' +
      (lib.exp ? ' + ' + lib.exp + ' × ' + lib.lib.expansion.name + (lib.exp > 1 ? 's' : '') + ' (' + lib.lib.expansion.sku + ')' : '');
    var tapeLines = [
      byQuote
        ? line('Cozaint Certified LTO cartridges ***', 'By quote: ' + num(cartridges) + ' × LTO-10 40 TB Certified cartridges. Not included in this total; please ask Cozaint for a quote (info@cozaint.com)', 0)
        : line('Cozaint Certified LTO cartridges ***', num(cartridges) + ' × ' + money2(cartPrice) + ' (' + calc.ltoCapacity + ' TB each' + (estimated ? '; estimated price, final price by quote' : '') + ')', cartridges * cartPrice),
      renew > 0 ? line('MARCIA Media Lifecycle Renewal ***', renewDetail, renewals * renew) : null,
      line('MARCIA LTO library ***', libText + ', ' + num(lib.slots) + ' cartridge slots', lib.cost),
      line('LTO library drives ***', num(nDrives) + ' × ' + money2(drv.price_usd) + ' (' + drv.name + ', ' + drv.sku + ')', nDrives * drv.price_usd),
      line('SAS connectivity ***', hbas + ' × ' + money2(hw.sas_hba.price_usd) + ' SAS adapter ' + (hbas === 1 ? 'card' : 'cards') + ' (HBA, ' + hw.sas_hba.sku + ') + ' +
        num(nDrives) + ' × ' + money2(hw.sas_cable.price_usd) + ' cables (one per tape drive)', hbas * hw.sas_hba.price_usd + nDrives * hw.sas_cable.price_usd),
      marcia ? line('MARCIA base software ***', '1 × ' + money2(marcia), marcia) : null,
      marcia && upd > 0 ? line('MARCIA annual software updates (optional) ***', updYears > 0
        ? updYears + (updYears === 1 ? ' year' : ' years') + ' × ' + money2(upd) + ' (years 2 to ' + years + '; ' + p.cozaint_software.annual_updates_sku + ', 15% of the MARCIA software price)'
        : 'None within 1 year (optional, ' + money2(upd) + ' a year from year 2)', updYears * upd) : null,
      line('Tier-1 servers', serverText + '. They run MARCIA and hold the disk tier; market price', serverCost),
      line('Tier-1 hardware RAID controller cards', z.tier.list.length + ' × ' + money2(T1.raid_card.price_usd) + ' (one in each Tier-1 server; market price)', z.tier.list.length * T1.raid_card.price_usd),
      line('Tier-1 hard drives', num(tDrives) + ' × ' + money2(tPrice) + ' (' + T1.hdd.capacity_tb + ' TB drives in RAID 6; ' + num(tierTb) + ' TB, ' + tierPct +
        '% of the video, kept on disk for instant playback; market price)', tDrives * tPrice),
      line('Replacement drives: failures **', num(tReplace) + ' × ' + money2(tPrice) + ' (Tier-1 drives only. Tape cartridges do not spin, so they do not wear out this way)',
        tReplace * tPrice),
      tDrives > 0 ? wearOutLine({ drives: tDrives, refreshes: tRefreshes, refreshDrives: tDrives * tRefreshes }, tPrice, years) : null,
      line('Replacement cartridges **', 'None. LTO cartridges are rated for ' + tapeLife() + ' years on the shelf, far longer than this ' + years + '-year period', 0),
      line('Power and cooling', tPow.kw.toFixed(1) + ' kW around the clock for ' + yrs(years) + ', cooling included. Cartridges on the shelf use no power',
        tPow.cost)
    ].filter(function (l) { return l; });

    // ---------- Cloud (average of several providers) ----------
    var months = years * 12;
    var cloudAvg = cloudAvgPerTb(tb);
    var cloudLines = [
      line('Cloud storage †', num(tb) + ' TB × ' + money2(cloudAvg.perTb) + ' per TB per month (average of ' + cloudAvg.list.length +
        ' cloud providers at this size) × ' + months + ' months', tb * cloudAvg.perTb * months)
    ];

    return {
      tb: tb, years: years, cartridges: cartridges, renewals: renewals,
      byQuote: byQuote,
      estimated: estimated,
      system: { servers: z.tier.list.length, tierDrives: tDrives, enclosures: 0, tierTb: tierTb, tapeDrives: nDrives, libSlots: lib.slots, libExpansions: lib.exp },
      tape: { lines: tapeLines, total: sum(tapeLines) },
      hdd: { lines: hddLines, total: sum(hddLines), rawTb: d.rawTb, perTb: avg, effPerTb: eff, priceBreak: brk },
      cloud: { lines: cloudLines, total: sum(cloudLines) }
    };
  }

  // ---------- Scenario B (Jay): same budget, longer retention ----------
  // Spend what the average hard drive system costs for the visitor's retention, and find how
  // many days of the same cameras' video Cozaint MARCIA can keep for that money. Same cameras,
  // same daily video and LTO drives; more cartridges and a bigger library. Costs are counted over
  // the ownership period, or over the whole time the video is kept if that is longer, so power and
  // the disk tier are never cut short to flatter tape. Searched up to 20 years of retention.
  var B_MAX_DAYS = 7300;
  var bTimer = null; // null until the first result is shown
  function tapeTotalFor(calc, days, years) {
    var c = {};
    for (var k in calc) c[k] = calc[k];
    c.retentionDays = days;
    c.totalTb = calc.totalTb * days / calc.retentionDays;
    return compute(c, Math.max(years, Math.ceil(days / 365))).tape.total;
  }
  function scenarioB(calc, years, budget) {
    var base = calc.retentionDays;
    if (!(base > 0) || !(calc.totalTb > 0) || !(budget > 0)) return null;
    if (quoteOnly(String(calc.ltoCapacity))) return null; // cartridge price unknown, so no fair same-budget comparison
    if (tapeTotalFor(calc, base, years) > budget) return null;
    var step = 30, best = base, d;
    for (d = base + step; d <= B_MAX_DAYS; d += step) if (tapeTotalFor(calc, d, years) <= budget) best = d;
    var top = Math.min(best + step - 1, B_MAX_DAYS);
    for (d = best + 1; d <= top; d++) if (tapeTotalFor(calc, d, years) <= budget) best = d;
    return {
      days: best, baseDays: base, budget: budget, capped: best > B_MAX_DAYS - step,
      times: best / base, tapeTotal: tapeTotalFor(calc, best, years), years: Math.max(years, Math.ceil(best / 365))
    };
  }
  function daysText(d) {
    if (d < 365) return num(d) + ' days';
    var y = Math.round(d / 365 * 10) / 10;
    return (y === Math.round(y) ? String(Math.round(y)) : y.toFixed(1)) + (y === 1 ? ' year' : ' years');
  }

  function table(title, part) {
    var rows = part.lines.map(function (l) {
      return '<tr><td><strong>' + esc(l.label) + '</strong><span>' + esc(l.detail) + '</span></td><td>' + money(l.amount) + '</td></tr>';
    }).join('');
    return '<table class="tco-table"><caption>' + esc(title) + '</caption><tbody>' + rows +
      '<tr class="tco-total"><td>Total</td><td>' + money(part.total) + '</td></tr></tbody></table>';
  }

  // Each note shows only its title until the visitor opens it.
  var openNotes = {};
  function noteBox(id, title, body) {
    var open = openNotes[id] ? ' open' : '';
    return '<details class="tco-footnote" data-note="' + id + '"' + open + '><summary>' + title + '</summary><div class="tco-note-body">' + body + '</div></details>';
  }

  // *** Cozaint pricing and Media Lifecycle Renewal
  function cozaintNote(r) {
    var ret = lastCalc && lastCalc.retentionDays > 0 ? lastCalc.retentionDays : 0;
    var gen = lastCalc ? String(lastCalc.ltoCapacity) : '18';
    var renew = renewalPrice(gen);
    return noteBox('cozaint', '*** Cozaint pricing and Media Lifecycle Renewal', '<p>Everything Cozaint sells is shown at Cozaint list price (MSRP): ' +
      'Cozaint Certified LTO media, the MARCIA LTO library and expansion modules, LTO library drives, SAS connectivity and MARCIA base software. ' +
      'Libraries are sold without drives. Optional MARCIA annual software updates start in year 2 (' + money2(softwareUpdates()) + ' a year, 15% of the MARCIA software price); technical support is quoted separately. ' +
      'LTO-10 40 TB cartridges are shown at an estimated price and included in the total; the final price is by quote. ' +
      'The Tier-1 servers, their hardware RAID controller cards and hard drives (the ' + Math.round(prices.tape_system.disk_tier_fraction * 100) + '% disk tier) are not Cozaint products, so they are shown at market price. ' +
      'Prices are from the Cozaint MARCIA MSRP price list, effective December 10, 2026. Certified Media is required for MARCIA-managed writing; renewal applies only to each eligible cartridge reformat and reuse. ' +
      'Freight, tax, installation and services are extra; suggested retail prices are nonbinding and subject to change.</p>' +
      (renew > 0 ? '<p><strong>MARCIA Media Lifecycle Renewal.</strong> The calculator buys enough cartridges to hold the retention period' +
        (ret ? ' (' + num(ret) + ' days)' : '') + '. When video on a cartridge is older than that, MARCIA automatically erases and reinitializes the cartridge ' +
        'and returns it to recording; Cozaint charges ' + money2(renew) + ' per cartridge each time (MSRP for this tape generation).</p>' +
        '<p><span class="tco-formula">renewals = cartridges × (days of ownership − retention days) ÷ retention days</span>. ' +
        'When the years of ownership equal the retention period, no cartridge is reused and there is no renewal charge.</p>' : ''));
  }

  // † Average cloud price
  function cloudNote(r) {
    var a = cloudAvgPerTb(r.tb);
    var items = a.list.map(function (x, i) {
      var steps = x.tiers.length > 1 ? ' (' + x.tiers.map(function (t) { return money2(t.usd_per_tb_month) + (t.up_to_tb == null ? ' above that' : ' up to ' + num(t.up_to_tb) + ' TB'); }).join(', ') + ')' : '';
      // Providers are shown by number, not by name.
      var url = x.company_url || x.source_url;
      return '<li>Verified cloud service provider ' + (i + 1) + ': ' + money2(a.per[i]) + ' per TB per month at ' + num(r.tb) + ' TB' + steps +
        (url ? ' · ' + link(url, 'View pricing') : '') + '</li>';
    }).join('');
    return noteBox('cloud', '† Average cloud price', '<p>Cloud storage is priced as the average of ' + a.list.length +
      ' verified cloud service providers\' standard storage, pay as you go, at the amount of video in this system (some providers charge less per TB as the amount grows):</p>' +
      '<ul class="tco-list">' + items + '</ul>' +
      '<p>Average: <strong>' + money2(a.perTb) + ' per TB per month</strong>. Not counted: the on-site recorder the cameras still need, ' +
      'the internet connection needed to upload video from every camera around the clock, download (retrieval) fees some providers charge, ' +
      'and minimum-storage or early-deletion fees. The real cloud cost is therefore higher. Prices are refreshed every month.</p>');
  }

  // **** Average complete surveillance system
  function systemsNote(r) {
    var list = systemsList();
    // Providers are shown by number, not by name (several are Cozaint partners).
    var items = list.map(function (x, i) {
      return '<li>Verified current system provider ' + (i + 1) + ': ' + money(x.price_usd) + ' for ' + num(x.raw_tb) + ' TB = ' + money2(x.price_usd / x.raw_tb) +
        ' per TB' + (x.source_url ? ' · ' + link(x.source_url, 'View listing') : '') + '</li>';
    }).join('');
    return noteBox('systems', '**** Average complete surveillance system', '<p>The hard drive option is priced as a complete, ready-made ' +
      'video surveillance storage system (recorder or video server with drives, operating system and warranty), the way customers actually buy one, ' +
      'not as a do-it-yourself build from parts. Its price is the average price per TB of raw disk across ' + list.length + ' complete systems from verified current system providers, at US reseller prices:</p>' +
      '<ul class="tco-list">' + items + '</ul>' +
      '<p>Average: <strong>' + money2(avgPerRawTb()) + ' per TB of raw disk</strong>. The video needs about 20% more raw disk than its size, ' +
      'because RAID 6 uses 2 of every 12 drives for protection. Competitor prices are discounted reseller prices, while Cozaint is at full list price, ' +
      'so the comparison leans in the competitors\' favor. The average is refreshed every month.' +
      (hddChanged().sys ? ' <strong>This estimate uses a price per TB you entered (' + money2(sysPerTb()) + ').</strong>' : '') + '</p>' +
      breaksHtml(r));
  }
  function breaksHtml(r) {
    var tiers = priceBreakTiers(), cur = r && r.hdd.priceBreak ? r.hdd.priceBreak.tier : 0;
    if (!tiers.length) return '';
    var rows = tiers.map(function (t, i) {
      var txt = 'Tier ' + (i + 1) + ', ' + tierRange(i) + ' of raw disk: ' + (t.discount > 0 ? Math.round(t.discount * 100) + '% off (' + money2(sysPerTb() * (1 - t.discount)) + ' per TB)' : 'no price break (' + money2(sysPerTb()) + ' per TB)');
      return '<li>' + (i + 1 === cur ? '<strong>' + txt + ' ← this estimate</strong>' : txt) + '</li>';
    }).join('');
    return '<p><strong>Volume price breaks.</strong> Larger systems are bought at a discount, so the average price per TB is reduced by the size of the system ' +
      '(the whole system gets its tier\'s price):</p><ul class="tco-list">' + rows + '</ul>';
  }

  // Plain-language summary of the whole method, for everyday visitors.
  function howNote(r) {
    var tier = Math.round(prices.tape_system.disk_tier_fraction * 100);
    var nSys = systemsList().length, nCloud = cloudProviders().length;
    var items = [
      '<li><strong>Your video.</strong> Cameras × bit rate per camera × retention days gives the storage needed: <strong>' + num(r.tb) + ' TB</strong> for these settings.</li>',
      '<li><strong>Cozaint MARCIA.</strong> Enough LTO tape cartridges to hold that video, plus the tape library, tape drives, MARCIA software, a small disk tier that keeps ' + tier +
        '% of the video ready for instant playback, and power. Cozaint products are at Cozaint list price.</li>',
      '<li><strong>Hard drive system.</strong> The same video on a typical complete, ready-made surveillance storage system, priced at the average cost per TB of ' + nSys +
        ' verified current system providers, with a volume price break for larger systems (up to ' + Math.round(Math.max.apply(null, priceBreakTiers().map(function (t) { return t.discount || 0; }).concat(0)) * 100) + '% off), plus power.</li>',
      '<li><strong>Cloud.</strong> The same video stored in the cloud, at the average monthly price of ' + nCloud + ' verified cloud service providers.</li>',
      '<li><strong>Over time.</strong> Everything is added up over the ' + yrs(r.years) + ' you own the system, including replacing hard drives that fail or wear out. Prices are checked every month.</li>'
    ];
    return noteBox('how', 'How these numbers are calculated', '<ol class="tco-list">' + items.join('') + '</ol>' +
      '<p>The notes below show the details behind each part.</p>');
  }

  // ** note: where the drive failure and wear-out figures come from.
  function failureNote() {
    var h = prices.hdd, list = mtbfSurvey(), ch = hddChanged();
    var ratings = list.map(function (x) { return num(x.mtbf_hours); }).join('; ');
    return noteBox('failures', '** How drive failures are counted',
      '<p>Hard drives spin 24 hours a day and wear out; tape cartridges sit still on a shelf until needed. The calculator counts two kinds of drive replacement.</p>' +
      '<p><strong>1. Failures during service.</strong> Drives × annual failure rate × years. The annual failure rate comes from the drive\'s MTBF ' +
      '(mean time between failures): <span class="tco-formula">annual failure rate = 1 − e<sup>−8,760 ÷ MTBF</sup></span> (8,760 = hours in a year). ' +
      'The MTBF used is <strong>' + num(hddMtbf()) + ' hours</strong>, a failure rate of ' + (hddAfr() * 100).toFixed(2) + '% a year' +
      (ch.mtbf ? ' (entered).' : ': the industry average of the manufacturers\' published MTBF ratings for ' + list.length +
        ' current enterprise and surveillance drive lines from all three hard drive manufacturers (' + ratings + ' hours).') +
      ' Manufacturer ratings come from lab testing; large real-world fleets report higher failure rates (' +
      link(h.annual_failure_rate_source_url, 'the published records of a large cloud storage company') + ': ' + (h.annual_failure_rate * 100).toFixed(2) + '% a year across about 350,000 drives). ' +
      'Failures are counted for the Cozaint disk tier; for the complete surveillance system they are assumed covered by the system warranty.</p>' +
      '<p><strong>2. Worn-out drives.</strong> Enterprise drives are rated and warrantied for ' + serviceLife() + ' years of 24/7 use (' +
      link(h.service_life_source_url, 'manufacturer data sheet') + '). Systems owned longer than that need every drive replaced, which the calculator adds for each ' +
      serviceLife() + '-year period (drives only). LTO cartridges are designed for a ' + tapeLife() + '-year archival life (' +
      link(prices.lto.archival_life_source_url, 'LTO media data sheet') + '), so the video on tape needs no replacement media.</p>');
  }

  function sourcesHtml() {
    var p = prices;
    var list = [
      ['Tier-1 servers', p.tier1.servers['4']], ['Tier-1 RAID controller card', p.tier1.raid_card], ['Tier-1 hard drives', p.tier1.hdd],
      ['Comparison hard drive', p.hdd], ['Electricity', p.electricity], ['Cooling', p.cooling]
    ];
    return list.map(function (x) {
      return '<a href="' + esc(x[1].source_url) + '" target="_blank" rel="noopener">' + esc(x[0]) + '</a>';
    }).join(' · ');
  }


  // ---------- Chart in the left column ----------
  var CATS = [
    { key: 'media', name: 'Storage media' },
    { key: 'hardware', name: 'Equipment' },
    { key: 'software', name: 'Software' },
    { key: 'power', name: 'Power and cooling' }
  ];
  function catOf(label) {
    if (/power/i.test(label)) return 'power';
    if (/^MARCIA .*software/.test(label)) return 'software';
    if (/cartridges|Tier-1 hard drives|replacement drives|renewal/i.test(label)) return 'media';
    return 'hardware';
  }
  function grouped(part) {
    var g = {};
    CATS.forEach(function (c) { g[c.key] = { total: 0, items: [] }; });
    part.lines.forEach(function (l) {
      var c = catOf(l.label);
      g[c].total += l.amount;
      if (l.amount > 0) g[c].items.push(l);
    });
    return g;
  }
  function compact(n) {
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M';
    if (n >= 1e3) return '$' + Math.round(n / 1e3).toLocaleString('en-US') + 'K';
    return money(n);
  }
  var chartBuilt = false;
  var chartData = {};
  function buildChart() {
    var bars = el('tcoBars');
    [['tape', 'Cozaint MARCIA'], ['hdd', 'HDD system (avg.)']].forEach(function (sys) {
      var row = document.createElement('div');
      row.className = 'tco-bar-row';
      var name = document.createElement('span');
      name.className = 'tco-bar-name';
      name.textContent = sys[1];
      var track = document.createElement('div');
      track.className = 'tco-track';
      CATS.forEach(function (c) {
        var seg = document.createElement('span');
        seg.className = 'tco-seg';
        seg.dataset.cat = c.key;
        seg.dataset.sys = sys[0];
        seg.tabIndex = 0;
        seg.style.width = '0%';
        seg.addEventListener('pointerenter', showTip);
        seg.addEventListener('pointerleave', hideTip);
        seg.addEventListener('focus', showTip);
        seg.addEventListener('blur', hideTip);
        track.appendChild(seg);
      });
      var total = document.createElement('span');
      total.className = 'tco-bar-total';
      total.id = 'tcoBarTotal-' + sys[0];
      row.appendChild(name);
      row.appendChild(track);
      row.appendChild(total);
      bars.appendChild(row);
    });
    var legend = el('tcoLegend');
    CATS.forEach(function (c) {
      var li = document.createElement('li');
      var sw = document.createElement('i');
      sw.style.background = 'var(--tco-' + c.key + ')';
      li.appendChild(sw);
      li.appendChild(document.createTextNode(c.name));
      legend.appendChild(li);
    });
    chartBuilt = true;
  }
  function showTip(e) {
    var seg = e.currentTarget, tip = el('tcoTip'), box = el('tcoChart');
    var d = chartData[seg.dataset.sys];
    if (!d) return;
    var g = d.groups[seg.dataset.cat];
    var cat = CATS.filter(function (c) { return c.key === seg.dataset.cat; })[0];
    tip.textContent = '';
    var strong = document.createElement('strong');
    strong.textContent = money(g.total);
    var sub = document.createElement('span');
    sub.textContent = cat.name + ' · ' + d.name + ' (' + Math.round(g.total / d.total * 100) + '% of ' + money(d.total) + ')';
    tip.appendChild(strong);
    tip.appendChild(sub);
    if (g.items.length > 1) {
      var ul = document.createElement('ul');
      g.items.forEach(function (l) {
        var li = document.createElement('li');
        var a = document.createElement('span'); a.textContent = l.label;
        var b = document.createElement('span'); b.textContent = money(l.amount);
        li.appendChild(a); li.appendChild(b); ul.appendChild(li);
      });
      tip.appendChild(ul);
    }
    tip.hidden = false;
    var sr = seg.getBoundingClientRect(), br = box.getBoundingClientRect();
    var left = sr.left - br.left + sr.width / 2 - tip.offsetWidth / 2;
    left = Math.max(8, Math.min(left, br.width - tip.offsetWidth - 8));
    tip.style.left = left + 'px';
    tip.style.top = (sr.top - br.top - tip.offsetHeight - 10) + 'px';
  }
  function hideTip() { el('tcoTip').hidden = true; }

  function renderChart(r) {
    var box = el('tcoChart');
    if (!box) return;
    if (!r) { box.hidden = true; if (el('tcoMbar')) el('tcoMbar').classList.add('is-empty'); return; }
    if (el('tcoMbar')) el('tcoMbar').classList.remove('is-empty');
    if (!chartBuilt) buildChart();
    box.hidden = false;
    chartData = {
      tape: { name: 'Cozaint MARCIA', total: r.tape.total, groups: grouped(r.tape) },
      hdd: { name: 'Average complete HDD surveillance system', total: r.hdd.total, groups: grouped(r.hdd) }
    };
    var max = Math.max(r.tape.total, r.hdd.total);
    ['tape', 'hdd'].forEach(function (sys) {
      var d = chartData[sys];
      var segs = el('tcoBars').querySelectorAll('.tco-seg[data-sys="' + sys + '"]');
      Array.prototype.forEach.call(segs, function (seg) {
        var g = d.groups[seg.dataset.cat];
        var pct = max > 0 ? g.total / max * 100 : 0;
        seg.style.width = (g.total > 0 ? Math.max(pct, 0.6) : 0) + '%';
        seg.classList.toggle('is-zero', !(g.total > 0));
        seg.setAttribute('aria-label', d.name + ', ' + CATS.filter(function (c) { return c.key === seg.dataset.cat; })[0].name + ': ' + money(g.total));
        if (!(g.total > 0)) seg.tabIndex = -1; else seg.tabIndex = 0;
      });
      el('tcoBarTotal-' + sys).textContent = money(d.total);
    });
    var saving = r.hdd.total - r.tape.total;
    var pct = r.hdd.total > 0 ? Math.round(saving / r.hdd.total * 100) : 0;
    var sub = el('tcoChartSub');
    var save = el('tcoSave');
    sub.textContent = '';
    if (saving > 0) {
      save.classList.remove('is-neg');
      el('tcoSaveLabel').textContent = 'You save with Cozaint MARCIA';
      el('tcoChartHero').textContent = money(saving);
      el('tcoSavePct').textContent = pct + '% lower cost';
      sub.appendChild(document.createTextNode('Savings over ' + yrs(r.years) + ' of ownership, for ' + num(r.tb) +
        ' TB of video, compared with the average complete hard drive surveillance system.'));
    } else {
      save.classList.add('is-neg');
      el('tcoSaveLabel').textContent = 'At this size, the average hard drive system costs less by';
      el('tcoChartHero').textContent = money(-saving);
      el('tcoSavePct').textContent = '';
      sub.appendChild(document.createTextNode('Over ' + yrs(r.years) + ' of ownership, for ' + num(r.tb) + ' TB of video.'));
    }
    var bar = el('tcoMbar');
    if (bar) {
      bar.classList.toggle('is-neg', !(saving > 0));
      el('tcoMbarText').textContent = saving > 0
        ? 'You save ' + money(saving) + ' (' + pct + '%) with Cozaint MARCIA'
        : 'Hard drives cost ' + money(-saving) + ' less at this size';
    }
    var note = el('tcoCloudNote');
    note.textContent = '';
    var times = r.tape.total > 0 ? r.cloud.total / r.tape.total : 0;
    note.appendChild(document.createTextNode('Cloud storage for the same video (average of ' + cloudProviders().length + ' providers): '));
    var s2 = document.createElement('strong'); s2.textContent = money(r.cloud.total);
    note.appendChild(s2);
    note.appendChild(document.createTextNode(times >= 1.1
      ? ', about ' + times.toFixed(1) + ' times the Cozaint MARCIA system.'
      : '.'));
  }

  // Scenario B card next to the Scenario A savings card.
  function renderScenB(b, r) {
    var box = el('tcoScenB'), sub = el('tcoScenBSub');
    if (!box) return;
    if (!b || !(b.days > b.baseDays)) {
      box.hidden = true;
      if (sub) sub.textContent = '';
      return;
    }
    box.hidden = false;
    el('tcoScenBHero').textContent = b.capped ? '20+ years' : daysText(b.days);
    el('tcoScenBPct').textContent = b.capped ? 'At least ' + Math.floor(b.times) + ' times longer' :
      (b.times >= 1.95 ? (Math.round(b.times * 10) / 10) + ' times longer' : Math.round((b.times - 1) * 100) + '% longer');
    if (sub) sub.textContent = 'Scenario B: for about the same ' + money(b.budget) + ' as the average hard drive system, Cozaint MARCIA keeps the same cameras\' video for ' +
      (b.capped ? '20 years or more' : num(b.days) + ' days') + ' instead of ' + num(b.baseDays) + ' days (MARCIA estimate ' + money(b.tapeTotal) +
      (b.years > r.years ? ', counted over ' + yrs(b.years) + ' so the whole retention period is covered' : '') + ').';
  }

  // ---------- Hard drive assumption boxes ----------
  function fillHdd() {
    if (!el('hddCap') || !prices) return;
    el('hddModel').textContent = prices.hdd.capacity_tb + ' TB enterprise hard drive'; // no maker names on the page
    el('hddCap').value = prices.hdd.capacity_tb;
    el('hddPrice').value = prices.hdd.price_usd.toFixed(2);
    el('hddMtbf').value = Math.round(mtbfIndustry());
    el('hddSysTb').value = avgPerRawTb().toFixed(2);
    el('hddNSurvey').textContent = mtbfSurvey().length;
    el('hddNSys').textContent = systemsList().length;
  }
  function readHdd() {
    var v = function (id) { var n = parseFloat(el(id).value); return n > 0 ? n : 0; };
    userHdd = { capacity_tb: v('hddCap'), price_usd: v('hddPrice'), mtbf_hours: v('hddMtbf'), sys_per_tb: v('hddSysTb') };
    render();
  }
  function showHddRate() {
    if (el('hddAfr')) el('hddAfr').textContent = (hddAfr() * 100).toFixed(2) + '%';
    var ch = hddChanged(), any = ch.capacity || ch.price || ch.mtbf || ch.sys;
    if (el('hddReset')) el('hddReset').hidden = !any;
  }

  // Years of ownership follow the retention period until the visitor changes them.
  var yearsTouched = false;
  function syncYears() {
    if (yearsTouched || !lastCalc || !(lastCalc.retentionDays > 0)) return;
    el('tcoYears').value = Math.max(1, Math.min(20, Math.round(lastCalc.retentionDays / 365)));
  }

  function render() {
    if (!prices || !lastCalc || !el('tcoBox')) return;
    syncYears();
    var years = Math.max(1, Math.min(20, parseFloat(el('tcoYears').value) || 5));
    if (!(lastCalc.totalTb > 0)) {
      el('tcoTape').textContent = '—';
      el('tcoHdd').textContent = '—';
      el('tcoCloud').textContent = '—';
      el('tcoSavings').textContent = 'Enter the number of cameras and retention days above to see costs.';
      el('tcoBreakdown').innerHTML = '';
      el('tcoStatus').textContent = '';
      renderChart(null);
      renderScenB(null);
      return;
    }
    var r = compute(lastCalc, years);

    el('tcoTape').textContent = money(r.tape.total);
    el('tcoHdd').textContent = money(r.hdd.total);
    el('tcoCloud').textContent = money(r.cloud.total);

    var saving = r.hdd.total - r.tape.total;
    var pct = r.hdd.total > 0 ? Math.round(saving / r.hdd.total * 100) : 0;
    el('tcoSavings').textContent = (saving > 0
      ? 'Cozaint MARCIA saves ' + money(saving) + ' (' + pct + '%) compared with the average complete hard drive surveillance system over ' + yrs(years) + ' of ownership.'
      : 'At this size, the average hard drive system costs less than Cozaint MARCIA.') +
      (r.byQuote ? ' The LTO-10 40 TB cartridges are sold by quote and are not included in the Cozaint MARCIA total; please ask Cozaint for a quote.' : '') +
      (r.estimated ? ' The LTO-10 40 TB cartridge price is an estimate; please ask Cozaint for a final quote (info@cozaint.com).' : '');

    Array.prototype.forEach.call(el('tcoBreakdown').querySelectorAll('details[data-note]'), function (d) { openNotes[d.dataset.note] = d.open; });
    el('tcoBreakdown').innerHTML =
      '<p class="tco-breakdown-title">* How these costs add up</p>' +
      table('Cozaint MARCIA (LTO tape with a ' + Math.round(prices.tape_system.disk_tier_fraction * 100) + '% disk tier)', r.tape) +
      table('Average complete hard drive surveillance system', r.hdd) +
      table('Cloud storage', r.cloud) +
      howNote(r) +
      failureNote() +
      cozaintNote(r) +
      systemsNote(r) +
      cloudNote(r) +
      '<p class="tco-notes">Prices updated ' + esc(prices.updated) + ' (Cozaint products at Cozaint list price; everything else at market or reseller prices)' +
      '. Cooling adds ' + Math.round((prices.cooling.pue - 1) * 100) + '% to equipment power (industry average). ' +
      'Not counted on any option: racks, network switches, video management (VMS) licenses, installation and support contracts. ' +
      'Sources: ' + sourcesHtml() + '.</p>';

    el('tcoStatus').textContent = '';
    showHddRate();
    renderChart(r);
    // Scenario B takes a few hundred quick cost runs, so it waits until typing pauses.
    var calcNow = lastCalc, b = bTimer === null ? scenarioB(calcNow, years, r.hdd.total) : null;
    window.COZAINT_TCO.last = { r: r, calc: calcNow, years: years, b: b };
    var finishB = function (bb) {
      renderScenB(bb, r);
      if (bb) {
        el('tcoSavings').appendChild(document.createTextNode(' Or spend the same ' + money(r.hdd.total) + ' and keep this video ' +
          (bb.capped ? 'for 20 years or more' : 'for about ' + daysText(bb.days) + ' (' + num(bb.days) + ' days)') + ' instead of ' + num(bb.baseDays) + ' days.'));
      }
    };
    if (bTimer === null) { finishB(b); bTimer = 0; }
    else {
      clearTimeout(bTimer);
      bTimer = setTimeout(function () {
        var bb = scenarioB(calcNow, years, r.hdd.total);
        if (window.COZAINT_TCO.last && window.COZAINT_TCO.last.r === r) window.COZAINT_TCO.last.b = bb;
        finishB(bb);
      }, 150);
    }
    document.dispatchEvent(new CustomEvent('cozaint:tco', { detail: window.COZAINT_TCO.last }));
  }

  // Shared with report.js (PDF handout): the latest result and the price notes.
  window.COZAINT_TCO = {
    last: null,
    prices: function () { return prices; },
    systems: function () { return systemsList(); },
    avgPerRawTb: function () { return avgPerRawTb(); },
    priceBreaks: function () { return priceBreakTiers().map(function (t, i) { return { tier: i + 1, range: tierRange(i), discount: t.discount || 0 }; }); },
    hdd: function () {
      return { model: prices.hdd.capacity_tb + ' TB enterprise hard drive', capacity: hddCapacity(), price: hddPrice(), mtbf: hddMtbf(),
        afr: hddAfr(), sysPerTb: sysPerTb(), industryMtbf: mtbfIndustry(), survey: mtbfSurvey().length, changed: hddChanged() };
    },
    cloud: function (tb) { return cloudAvgPerTb(tb); },
    serviceLife: function () { return serviceLife(); },
    tapeLife: function () { return tapeLife(); },
    renewalPrice: function (gen) { return renewalPrice(String(gen)); },
    daysText: function (d) { return daysText(d); },
    // Scenario B for the latest result, worked out now if the short typing pause hasn't ended yet.
    scenarioB: function () {
      var l = this.last;
      if (!l || !l.r) return null;
      if (l.b === undefined || l.b === null) l.b = scenarioB(l.calc, l.years, l.r.hdd.total);
      return l.b;
    }
  };

  document.addEventListener('cozaint:calc', function (e) {
    lastCalc = e.detail;
    render();
  });

  document.addEventListener('DOMContentLoaded', function () {
    if (!el('tcoBox')) return;
    el('tcoYears').addEventListener('input', function () { yearsTouched = true; render(); });
    ['hddCap', 'hddPrice', 'hddMtbf', 'hddSysTb'].forEach(function (id) {
      if (el(id)) { el(id).addEventListener('input', readHdd); el(id).addEventListener('change', readHdd); }
    });
    if (el('hddReset')) el('hddReset').addEventListener('click', function () { userHdd = {}; fillHdd(); render(); });
    // Phones: show the savings bar while the chart is off screen and the calculator card is on screen.
    var mbar = el('tcoMbar'), chart = el('tcoChart'), section = document.querySelector('#calculator .calc-card');
    if (mbar && chart && section && window.IntersectionObserver) {
      var chartVisible = true, sectionVisible = false;
      var update = function () { mbar.classList.toggle('is-shown', !chartVisible && sectionVisible); };
      new IntersectionObserver(function (es) { chartVisible = es[0].isIntersecting; update(); }).observe(chart);
      new IntersectionObserver(function (es) { sectionVisible = es[0].isIntersecting; update(); }).observe(section);
      mbar.addEventListener('click', function (e) {
        e.preventDefault();
        chart.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    el('tcoYears').addEventListener('change', render);
    loadPrices(0);
  });
})();
