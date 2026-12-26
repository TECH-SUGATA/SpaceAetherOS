// Sign-in helpers, Mission Tools and quick search
(() => {
  const API = 'https://spaceaetheros.onrender.com';
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const when = (d) => new Date(d).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  // ── Sign-in screen ──
  document.querySelectorAll('[data-eye]').forEach((b) => b.addEventListener('click', () => {
    const input = $(b.dataset.eye);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    b.firstElementChild.textContent = show ? 'visibility_off' : 'visibility';
    b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  }));
  ['signup-name', 'login-email', 'login-pw', 'login-confirm-pw'].forEach((id) =>
    $(id).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); window.handleEmailAuth?.(); }
    }));

  const meter = () => {
    const v = $('login-pw').value;
    const signup = $('confirm-password-wrap').style.display !== 'none';
    $('ax-strength').style.display = signup && v ? 'block' : 'none';
    const score = [v.length >= 6, v.length >= 10, /[a-z]/.test(v) && /[A-Z]/.test(v), /\d/.test(v) && /[^A-Za-z0-9]/.test(v)].filter(Boolean).length;
    const [label, colour] = [['Too short', '#ff7070'], ['Weak', '#ff9f5a'], ['Fair', '#facc15'], ['Good', '#86efac'], ['Strong', '#34d399']][v.length < 6 ? 0 : score];
    const bar = $('ax-strength').firstElementChild;
    bar.style.width = `${Math.max(1, score) * 25}%`;
    bar.style.background = colour;
    $('ax-strength').lastElementChild.textContent = `Password strength: ${label}`;
  };
  $('login-pw').addEventListener('input', meter);
  $('auth-mode-text').addEventListener('click', () => setTimeout(meter));

  // ── Station passes ──
  function calendarFile(pass) {
    const stamp = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AetherOS//EN', 'BEGIN:VEVENT',
      `UID:${stamp(pass.rise)}@aetheros`, `DTSTAMP:${stamp(Date.now())}`,
      `DTSTART:${stamp(pass.rise)}`, `DTEND:${stamp(pass.set)}`, 'SUMMARY:Space Station overhead',
      'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', 'DESCRIPTION:Space Station overhead', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = el('a', '+ Add to calendar', 'ax-btn');
    a.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(text)}`;
    a.download = 'iss-pass.ics';
    return a;
  }

  async function loadPasses(lat, lon) {
    const box = $('ax-passes');
    box.replaceChildren(el('p', 'Calculating… the server can take a minute to wake up.', 'ax-sub'));
    try {
      const res = await fetch(`${API}/api/iss/pass/predict?lat=${lat}&lon=${lon}&hours=72`);
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      if (json.data.stale) throw new Error('Live orbit data is unavailable right now. Please try later.');
      const passes = json.data.passes.slice(0, 3);
      if (!passes.length) return box.replaceChildren(el('p', 'No passes above 10° in the next 3 days.', 'ax-sub'));
      box.replaceChildren(...passes.map((p) => {
        const row = el('div', undefined, 'ax-row');
        row.append(el('strong', when(p.rise)),
          el('span', `${Math.round(p.durationSeconds / 60)} min · up to ${Math.round(p.maxElevationDeg)}° high · look ${p.direction}`),
          el('br'), calendarFile(p));
        return row;
      }));
    } catch (err) {
      box.replaceChildren(el('p', err.message === 'Failed to fetch' ? 'Could not reach the server.' : err.message, 'ax-sub'));
    }
  }

  $('ax-pass-btn').addEventListener('click', () => {
    const fail = () => $('ax-passes').replaceChildren(el('p', 'Location is blocked. Allow it in your browser and try again.', 'ax-sub'));
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      (pos) => loadPasses(pos.coords.latitude.toFixed(2), pos.coords.longitude.toFixed(2)), fail, { timeout: 15000 });
  });

  // ── Launches (cached for 30 minutes: the free API has a low request limit) ──
  let launches = null;
  const read = () => { try { return JSON.parse(localStorage.getItem('ax_launches')); } catch { return null; } };

  async function loadLaunches() {
    let saved = read();
    if (!saved || Date.now() - saved.at > 30 * 60 * 1000) {
      try {
        const res = await fetch('https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=8');
        if (!res.ok) throw new Error(res.status);
        const list = (await res.json()).results.map((l) => ({ name: l.name, net: l.net, by: l.launch_service_provider?.name, status: l.status?.abbrev }));
        saved = { at: Date.now(), list };
        try { localStorage.setItem('ax_launches', JSON.stringify(saved)); } catch { /* private mode */ }
      } catch { /* fall back to the saved copy */ }
    }
    launches = (saved?.list || []).filter((l) => new Date(l.net) > Date.now()).slice(0, 4);
    const box = $('ax-launches');
    if (!launches.length) return box.replaceChildren(el('p', 'Launch schedule unavailable. Try again later.'));
    box.replaceChildren(...launches.map((l) => {
      const row = el('div', undefined, 'ax-row');
      const count = el('span', '', 'ax-count');
      count.dataset.net = l.net;
      row.append(el('strong', l.name), el('span', `${l.by || ''} · ${when(l.net)} · ${l.status || ''}`), el('br'), count);
      return row;
    }));
    tick();
  }

  function tick() {
    document.querySelectorAll('[data-net]').forEach((n) => {
      const s = Math.max(0, Math.floor((new Date(n.dataset.net) - Date.now()) / 1000));
      n.textContent = `T- ${Math.floor(s / 86400)}d ${Math.floor(s / 3600) % 24}h ${Math.floor(s / 60) % 60}m ${s % 60}s`;
    });
  }
  setInterval(tick, 1000);

  // ── Moon phase (average lunar month, accurate to within about a day) ──
  function moon() {
    const month = 29.530588853;
    const p = (((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % month) / month;
    const lit = (1 - Math.cos(2 * Math.PI * p)) / 2;
    const names = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
    const rx = Math.abs(Math.cos(2 * Math.PI * p)) * 50;
    const waxing = p < 0.5;
    const path = `M60 10 A50 50 0 0 ${waxing ? 1 : 0} 60 110 A${rx} 50 0 0 ${(lit > 0.5) === waxing ? 1 : 0} 60 10Z`;
    const toFull = Math.round((((0.5 - p + 1) % 1) * month));
    $('ax-moon').innerHTML = `<svg width="150" height="150" viewBox="0 0 120 120" role="img" aria-label="Moon phase"><circle cx="60" cy="60" r="50" fill="#1b2340"/><path d="${path}" fill="#e8eeff"/></svg>
      <h3>${names[Math.round(p * 8) % 8]}</h3><p class="ax-sub">${Math.round(lit * 100)}% lit · full moon in about ${toFull} days</p>`;
  }

  // ── Quick search (Ctrl/Cmd + K) ──
  const go = (page, id) => () => { window.showPage(page); if (id) $(id)?.scrollIntoView({ behavior: 'smooth' }); };
  const actions = [
    ['Home', go('landing')], ['Command Center', go('dashboard')], ['ISS live tracker', go('dashboard', 'iss')],
    ['Asteroid watch', go('dashboard', 'asteroids')], ['Ask the AI Oracle', go('dashboard', 'ai')],
    ['Station passes over me', go('landing', 'tools')], ['Next launches', go('landing', 'tools')], ["Tonight's Moon", go('landing', 'tools')],
    ['About AetherOS', go('landing', 'about')], ['Developer', go('landing', 'developer')], ['Sign out', () => window.handleSignOut()],
  ];
  const palette = el('div'); palette.id = 'ax-palette';
  const panel = el('div'); const search = el('input', undefined, 'ax-input'); const list = el('div');
  search.placeholder = 'Where to?'; search.setAttribute('aria-label', 'Quick search');
  panel.append(search, list); palette.append(panel);
  const fab = el('button'); fab.id = 'ax-fab'; fab.type = 'button'; fab.setAttribute('aria-label', 'Quick search');
  fab.append(el('span', 'search', 'msym'));
  document.body.append(palette, fab);

  const close = () => palette.classList.remove('open');
  const render = () => {
    const q = search.value.trim().toLowerCase();
    list.replaceChildren(...actions.filter(([n]) => n.toLowerCase().includes(q)).map(([name, run], i) => {
      const b = el('button', name, i === 0 ? 'sel' : '');
      b.type = 'button';
      b.onclick = () => { close(); run(); };
      return b;
    }));
  };
  const open = () => {
    if (!window.aetherCurrentUser) return;
    palette.classList.add('open'); search.value = ''; render(); search.focus();
  };
  fab.onclick = open;
  search.oninput = render;
  search.onkeydown = (e) => { if (e.key === 'Enter') list.firstElementChild?.click(); };
  palette.onclick = (e) => { if (e.target === palette) close(); };
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
    if (e.key === 'Escape') close();
  });

  // Load the tools once someone is signed in
  let loaded = false;
  const sync = () => {
    const signedIn = Boolean(window.aetherCurrentUser);
    document.body.classList.toggle('ax-in', signedIn);
    if (!signedIn) close();
    if (signedIn && !loaded) { loaded = true; moon(); loadLaunches(); }
  };
  new MutationObserver(sync).observe($('page-landing'), { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(sync).observe($('page-login'), { attributes: true, attributeFilter: ['class'] });
  sync();
})();
