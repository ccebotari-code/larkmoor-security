(function(){
  const LM = window.LM || { log(){}, attempt(){ return 1 }, nextAttempt(){}, outcome(){ return 'ok' } };
  const $ = id => document.getElementById(id);
  const step1 = $('step1'), step2 = $('step2'), result = $('result');
  const dateSel = $('date'), timeSel = $('time');
  const FIELDS = ['name', 'email', 'company', 'service', 'message'];
  const HOURS = [9, 10, 11, 12, 13, 14, 15, 16];
  const taken = new Set();
  let last = null;
  function hash(s){
    let x = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0 }
    return x >>> 0;
  }
  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hh = h => pad(h) + ':00';
  function days(){
    const now = new Date();
    const out = [];
    for (let i = 1; i <= 14; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const wd = d.getDay();
      if (wd === 0 || wd === 6) continue;
      out.push({ key: keyOf(d), label: d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) });
    }
    const nOpen = 3 + (hash(keyOf(now)) % 2);
    const open = new Set(out.slice().sort((a, b) => hash(a.key) - hash(b.key)).slice(0, nOpen).map(x => x.key));
    out.forEach(x => { x.open = open.has(x.key) });
    return out;
  }
  function freeHours(key){
    const n = 2 + (hash(key) % 2);
    return new Set(HOURS.slice().sort((a, b) => hash(key + ' ' + hh(a)) - hash(key + ' ' + hh(b))).slice(0, n).map(hh));
  }

  const DAYS = days();

  function fillDates(){
    const keep = dateSel.value;
    const opts = ['<option value="">Choose a date</option>'];
    DAYS.forEach(d => {
      const free = d.open ? [...freeHours(d.key)].filter(t => !taken.has(d.key + ' ' + t)) : [];
      const ok = free.length > 0;
      opts.push('<option value="' + d.key + '"' + (ok ? '' : ' disabled') + '>' + d.label + (ok ? '' : ' (fully booked)') + '</option>');
    });
    dateSel.innerHTML = opts.join('');
    const o = [...dateSel.options].find(x => x.value === keep && !x.disabled);
    dateSel.value = o ? keep : '';
  }

  function fillTimes(){
    const key = dateSel.value;
    if (!key) {
      timeSel.innerHTML = '<option value="">Choose a date first</option>';
      timeSel.disabled = true;
      return;
    }
    const free = freeHours(key);
    const opts = ['<option value="">Choose a time</option>'];
    HOURS.forEach(h => {
      const t = hh(h);
      const ok = free.has(t) && !taken.has(key + ' ' + t);
      opts.push('<option value="' + t + '"' + (ok ? '' : ' disabled') + '>' + t + ' CET' + (ok ? '' : ' (taken)') + '</option>');
    });
    timeSel.innerHTML = opts.join('');
    timeSel.disabled = false;
  }

  function setError(id, msg){
    const el = $(id), err = $(id + '-error');
    if (err) err.textContent = msg || '';
    if (el) { if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid') }
  }
  const values = () => Object.fromEntries(FIELDS.map(f => [f, $(f).value.trim()]));

  function show(n){
    step1.hidden = n !== 1;
    step2.hidden = n !== 2;
    result.hidden = n !== 3;
    try { const r = $('booking').getBoundingClientRect(); if (r.top < 0) $('booking').scrollIntoView({ block: 'start' }) } catch (e) {}
  }

  step1.addEventListener('submit', e => {
    e.preventDefault();
    const v = values();
    const bad = [], why = {};
    setError('name', ''); setError('email', '');
    if (!v.name) { bad.push('name'); why.name = 'empty'; setError('name', 'Please enter your full name.') }
    if (!v.email) { bad.push('email'); why.email = 'empty'; setError('email', 'Please enter your work email.') }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) { bad.push('email'); why.email = 'invalid'; setError('email', 'Please enter a valid email address, like name@company.com.') }
    if (bad.length) {
      LM.log('validation_error', { step: 1, fields: bad, reasons: why });
      $(bad[0]).focus();
      return;
    }
    LM.log('step1_submitted', v);
    const svc = $('service');
    $('who').textContent = v.name + ' · ' + v.email + (v.company ? ' · ' + v.company : '') + (svc.value ? ' · ' + svc.options[svc.selectedIndex].text : '');
    fillDates();
    fillTimes();
    show(2);
    dateSel.focus();
  });

  dateSel.addEventListener('change', () => { setError('date', ''); setError('time', ''); fillTimes() });
  timeSel.addEventListener('change', () => { setError('time', '') });
  $('back').addEventListener('click', () => { show(1); $('name').focus() });

  step2.addEventListener('submit', e => {
    e.preventDefault();
    const bad = [];
    setError('date', ''); setError('time', '');
    if (!dateSel.value) { bad.push('date'); setError('date', 'Please choose a date.') }
    if (!timeSel.value) { bad.push('time'); if (dateSel.value) setError('time', 'Please choose a time.') }
    if (bad.length) {
      LM.log('validation_error', { step: 2, fields: bad });
      $(bad[0]).focus();
      return;
    }
    const outcome = LM.outcome();
    const label = dateSel.options[dateSel.selectedIndex].text;
    last = { date: dateSel.value, time: timeSel.value, label };
    LM.log('step2_submitted', { date: last.date, time: last.time, dateLabel: label, timezone: 'CET', outcome });
    LM.nextAttempt();
    if (outcome === 'ok') {
      $('result-title').textContent = 'Consultation booked';
      $('result-text').textContent = 'Check your email for the confirmation. See you on ' + label + ' at ' + last.time + ' CET.';
      $('result-again').hidden = true;
    } else {
      taken.add(last.date + ' ' + last.time);
      $('result-title').textContent = 'Consultation not booked';
      $('result-text').textContent = 'That time is no longer available. Please pick another time.';
      $('result-again').hidden = false;
    }
    show(3);
    $('result-title').setAttribute('tabindex', '-1');
    $('result-title').focus();
  });

  $('again').addEventListener('click', () => {
    LM.log('pick_another_time', last ? { date: last.date, time: last.time } : {});
    fillDates();
    fillTimes();
    setError('date', ''); setError('time', '');
    show(2);
    dateSel.focus();
  });
  try {
    const s = new URLSearchParams(location.search).get('service');
    if (s && [...$('service').options].some(o => o.value === s)) $('service').value = s;
  } catch (e) {}

  step1.addEventListener('input', e => { if (e.target.id === 'name' || e.target.id === 'email') setError(e.target.id, '') });
})();
