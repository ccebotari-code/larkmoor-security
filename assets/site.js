(function(){
  const P = 'lm_';
  const store = {
    get(k){ try { return sessionStorage.getItem(P + k) } catch (e) { return null } },
    set(k, v){ try { sessionStorage.setItem(P + k, String(v)) } catch (e) {} }
  };
  let sid = store.get('sid');
  if (!sid) { sid = Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('sid', sid) }

  const query = location.search.replace(/^\?/, '');
  if (store.get('landing') === null) store.set('landing', query);
  const v = new URLSearchParams(query).get('v');
  if (v) store.set('v', v);

  const num = k => parseInt(store.get(k) || '0', 10) || 0;
  let att = num('attempt') || 1, seq = num('seq');

  function log(type, data){
    store.set('seq', ++seq);
    const ev = {
      type, ts: new Date().toISOString(), session: sid, seq, attempt: att,
      page: document.body.dataset.page, query, landing: store.get('landing') || '', v: store.get('v') || '',
      referrer: document.referrer, userAgent: navigator.userAgent,
      viewport: innerWidth + 'x' + innerHeight, screen: screen.width + 'x' + screen.height, data: data || {}
    };
    try {
      const all = JSON.parse(localStorage.getItem(P + 'log') || '[]');
      all.push(ev);
      localStorage.setItem(P + 'log', JSON.stringify(all.slice(-500)));
    } catch (e) {}
    try {
      if (window.clarity) {
        window.clarity('set', 'landing', ev.landing || 'none');
        window.clarity('set', 'attempt', String(att));
        window.clarity('event', type + (ev.data.outcome ? '_' + ev.data.outcome : ''));
      }
    } catch (e) {}
  }

  window.LM = {
    log,
    attempt(){ return att },
    nextAttempt(){ store.set('attempt', ++att) },
    outcome(){
      const k = store.get('v');
      if (k === '1') return 'ok';
      if (k === '2') return att === 1 ? 'fail' : 'ok';
      if (k === '3') return 'fail';
      return Math.random() < 0.5 ? 'ok' : 'fail';
    }
  };
  log('page_view');

  document.querySelector('.cn').addEventListener('click', () => {
    log('nav_click');
    location.href = new URL('../book.html', document.querySelector('script[src$="assets/site.js"]').src).href;
  });

  const note = store.get('note');
  if (note) {
    try { sessionStorage.removeItem(P + 'note') } catch (e) {}
    const el = document.createElement('div');
    el.className = 'note';
    el.textContent = note;
    document.body.append(el);
    log('note_shown', { note });
    setTimeout(() => { el.remove(); log('note_hidden') }, 4000);
  }
})();
