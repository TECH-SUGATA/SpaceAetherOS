// AetherOS app shell
(() => {
  const API = 'https://spaceaetheros.onrender.com';
  const $ = (id) => document.getElementById(id);

  // ── Helpers ──
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => { if (v !== undefined) n[k] = v; });
    n.append(...kids.filter((k) => k !== null && k !== undefined));
    return n;
  };
  const ICONS = {
    orbit: '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10.5" ry="4" transform="rotate(-28 12 12)"/>',
    home: '<path d="M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5"/>',
    iss: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    rocket: '<path d="M12 15l-3-3c1-4 5-9 11-9 0 6-5 10-9 11zM9 12H4l3-4h4M12 15v5l4-3v-4M6 16l-2 4 4-2"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    rock: '<path d="M8 4l8 1 4 7-4 8-9-1-4-6z"/><path d="M10 10h.01M14 15h.01" stroke-width="3"/>',
    news: '<path d="M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-3 2M7 9h7M7 13h7"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    moon: '<path d="M20 14A8 8 0 1110 4a6.5 6.5 0 0010 10z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14"/>',
    install: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    out: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>',
  };
  const icon = (name) => {
    const t = document.createElement('template');
    t.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
    return t.content.firstChild;
  };
  document.querySelectorAll('[data-icon]').forEach((n) => n.append(icon(n.dataset.icon)));
  const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : undefined);
  const when = (d) => new Date(d).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const num = (n, d = 0) => Number(n).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });
  const store = {
    get(s, k) { try { return window[s].getItem(k); } catch { return null; } },
    set(s, k, v) { try { window[s].setItem(k, v); } catch { /* private mode */ } },
    drop(k) { ['localStorage', 'sessionStorage'].forEach((s) => { try { window[s].removeItem(k); } catch { /* ignore */ } }); },
  };

  // ── Backend ──
  let token = null;
  let user = null;
  async function api(path, body, method) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    let res;
    try {
      res = await fetch(API + path, { method: method || (body ? 'POST' : 'GET'), headers, body: body ? JSON.stringify(body) : undefined });
    } catch {
      throw new Error('Could not reach the server. It may be waking up, so try again in a minute.');
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw Object.assign(new Error(json.message || `Request failed (${res.status}).`), { status: res.status });
    return json.data;
  }
  window.Aether = { api };

  // ── Sign-in screen ──
  let signup = false;
  let busy = false;
  const message = (text) => { $('auth-message').textContent = text || ''; };
  const setBusy = (on, label) => {
    busy = on;
    $('submit').disabled = $('google').disabled = on;
    $('submit').textContent = on ? label : signup ? 'Create account' : 'Log in';
  };
  $('switch').onclick = () => {
    signup = !signup;
    message('');
    document.querySelector('.signup-only').hidden = !signup;
    $('auth-title').textContent = signup ? 'Create account' : 'Welcome back';
    $('auth-sub').textContent = signup ? 'Join AetherOS in a few seconds.' : 'Log in to your AetherOS account.';
    $('switch-text').textContent = signup ? 'Already have an account?' : 'New to AetherOS?';
    $('switch').textContent = signup ? 'Log in' : 'Create an account';
    $('password').autocomplete = signup ? 'new-password' : 'current-password';
    setBusy(false);
  };
  $('eye').onclick = () => {
    const show = $('password').type === 'password';
    $('password').type = show ? 'text' : 'password';
    $('eye').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  };

  function signedIn(data) {
    if (!data?.token || !data?.user) throw new Error('The server did not return a login session.');
    ({ token, user } = data);
    store.drop('aether_token');
    store.set($('keep').checked ? 'localStorage' : 'sessionStorage', 'aether_token', token);
    openApp();
  }

  $('auth-form').onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const name = $('name').value.trim();
    const email = $('email').value.trim().toLowerCase();
    const password = $('password').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return message('Enter a valid email address.');
    if (!password) return message('Enter your password.');
    if (signup && name.length < 2) return message('Enter your name (at least 2 characters).');
    if (signup && password.length < 6) return message('Use at least 6 characters for your password.');
    message('');
    setBusy(true, signup ? 'Creating account…' : 'Logging in…');
    try {
      signedIn(await api(signup ? '/api/auth/register' : '/api/auth/login', signup ? { name, email, password } : { email, password }));
    } catch (err) { message(err.message); } finally { setBusy(false); }
  };
  $('google').onclick = async () => {
    if (busy) return;
    if (!window.Aether.google) return message('Google sign-in is still loading. Try again in a moment.');
    message('');
    setBusy(true, 'Connecting to Google…');
    try { signedIn(await window.Aether.google()); } catch (err) {
      window.Aether.googleSignOut();
      message(err.message);
    } finally { setBusy(false); }
  };

  function signOutNow() {
    token = user = null;
    store.drop('aether_token');
    window.Aether.googleSignOut?.();
    location.reload();
  }

  // ── Data (each source loads once, then is reused) ──
  const cache = {};
  const once = (key, load) => {
    cache[key] ??= load().catch((err) => { delete cache[key]; throw err; });
    return cache[key];
  };
  const ISS = 'https://api.wheretheiss.at/v1/satellites/25544';
  const getJson = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`Request failed (${r.status}).`); return r.json(); };
  const data = {
    history: () => once('history', () => {
      const now = Math.floor(Date.now() / 1000);
      return getJson(`${ISS}/positions?timestamps=${Array.from({ length: 10 }, (_, i) => now - (9 - i) * 600).join(',')}`);
    }),
    launches: () => once('launches', async () => {
      let saved = null;
      try { saved = JSON.parse(store.get('localStorage', 'ax_launches')); } catch { /* bad cache */ }
      if (!saved?.list?.[0]?.id || Date.now() - saved.at > 30 * 60 * 1000) {
        try {
          const json = await getJson('https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=20');
          saved = { at: Date.now(), list: json.results.map((l) => ({ id: l.id, name: l.name, net: l.net, by: l.launch_service_provider?.name, status: l.status?.abbrev })) };
          store.set('localStorage', 'ax_launches', JSON.stringify(saved));
        } catch (err) { if (!saved?.list?.[0]?.id) throw err; }
      }
      return saved.list.filter((l) => new Date(l.net) > Date.now());
    }),
    rocks: () => once('rocks', async () => {
      const feed = await api('/api/nasa/asteroids');
      const odd = await api('/api/nasa/asteroids/anomalies').catch(() => ({ anomalies: [] }));
      return { ...feed, odd: new Set((odd.anomalies || []).map((a) => a.id)) };
    }),
    apod: () => once('apod', () => api('/api/nasa/apod')),
    news: () => once('news', () => api('/api/news?limit=15')),
    watch: () => once('watch', () => api('/api/dashboard/favorites')),
  };

  // ── Live ISS and ticker ──
  let iss = null;
  let trail = [];
  let map = null;
  let marker = null;
  let line = null;
  const facts = {};

  function moon() {
    const p = (((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % 29.530588853) / 29.530588853;
    const names = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
    return { p, name: names[Math.round(p * 8) % 8], lit: Math.round((1 - Math.cos(2 * Math.PI * p)) * 50) };
  }

  function ticker() {
    const items = [
      iss && ['ISS ALT', `${num(iss.altitude, 1)} km`], iss && ['SPEED', `${num(iss.velocity)} km/h`],
      iss && ['LAT', `${num(iss.latitude, 2)}°`], iss && ['LON', `${num(iss.longitude, 2)}°`],
      facts.rocks && ['ASTEROIDS', `${facts.rocks} today`], facts.launch && ['NEXT LAUNCH', facts.launch],
      ['MOON', `${moon().lit}% lit`],
    ].filter(Boolean);
    const box = $('ticker');
    // Two copies make the scroll loop without a gap; reuse nodes so it does not restart
    [...items, ...items].forEach(([k, v], i) => {
      const s = box.children[i] || box.appendChild(el('span', {}, el('b'), ''));
      s.firstChild.textContent = k;
      s.lastChild.textContent = v;
    });
    while (box.children.length > items.length * 2) box.lastChild.remove();
  }

  async function poll() {
    if (!user || document.hidden) return;
    try {
      iss = await getJson(ISS);
      trail = [...trail.slice(-120), [iss.latitude, iss.longitude]];
    } catch { iss = null; }
    $('live').textContent = iss ? 'Live' : 'Offline';
    $('live').classList.toggle('off', !iss);
    ticker();
    paintIss();
  }

  function paintIss() {
    document.querySelectorAll('[data-iss]').forEach((n) => {
      const k = n.dataset.iss;
      n.textContent = !iss ? '—' : k === 'velocity' ? `${num(iss.velocity)} km/h` : k === 'altitude' ? `${num(iss.altitude, 1)} km` : `${num(iss[k], 2)}°`;
    });
    if (map && iss) {
      marker.setLatLng([iss.latitude, iss.longitude]);
      // Break the path at the date line so it does not streak across the map
      const parts = [[]];
      trail.forEach((pt, i) => { if (i && Math.abs(pt[1] - trail[i - 1][1]) > 180) parts.push([]); parts.at(-1).push(pt); });
      line.setLatLngs(parts);
      map.panTo([iss.latitude, iss.longitude]);
    }
  }

  // ── Views ──
  const card = (...kids) => el('div', { className: 'card' }, ...kids);
  const title = (t) => el('h2', { textContent: t });
  const note = (t) => el('p', { className: 'muted', textContent: t });
  // Show a placeholder, then fill it when the data arrives
  function later(load, draw) {
    const box = card(note('Loading…'));
    load().then((d) => box.replaceChildren(...[draw(d)].flat()))
      .catch((err) => box.replaceChildren(note(err.message === 'Failed to fetch' ? 'Unavailable right now.' : err.message)));
    return box;
  }

  function chart(points, unit) {
    const vals = points.map((p) => p.altitude);
    const min = Math.min(...vals); const max = Math.max(...vals);
    const xy = vals.map((v, i) => `${(i / (vals.length - 1)) * 300},${90 - ((v - min) / (max - min || 1)) * 78}`).join(' ');
    const t = document.createElement('template');
    t.innerHTML = `<svg class="chart" viewBox="0 0 300 100" preserveAspectRatio="none"><polygon points="0,100 ${xy} 300,100" fill="#14b8a622"/><polyline points="${xy}" fill="none" stroke="#14b8a6" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`;
    return [t.content.firstChild, el('div', { className: 'axis' }, el('span', { textContent: `Low ${num(min, 1)} ${unit}` }), el('span', { textContent: `High ${num(max, 1)} ${unit}` }))];
  }

  function stat(label, value, sub) {
    return el('div', { className: 'card stat' }, el('p', { textContent: label }), value, el('small', { textContent: sub }));
  }

  async function toggleWatch(launch, button) {
    button.disabled = true;
    try {
      const list = await data.watch();
      const has = list.some((f) => f.launchId === launch.id);
      if (has) await api(`/api/dashboard/favorites/${encodeURIComponent(launch.id)}`, null, 'DELETE');
      else await api('/api/dashboard/favorites', { launchId: launch.id, name: launch.name, dateUtc: launch.net, rocketName: launch.by || '', upcoming: true });
      delete cache.watch;
      button.classList.toggle('on', !has);
      if (current === 'watch') show('watch');
    } catch (err) { alert(err.message); } finally { button.disabled = false; }
  }

  function launchRow(launch) {
    const star = el('button', { className: 'star', type: 'button', ariaLabel: `Watch ${launch.name}` }, icon('star'));
    star.onclick = () => toggleWatch(launch, star);
    data.watch().then((list) => star.classList.toggle('on', list.some((f) => f.launchId === launch.id))).catch(() => {});
    const count = el('small', { className: 'up' });
    count.dataset.net = launch.net || '';
    return el('div', { className: 'row' }, el('div', {}, el('b', { textContent: launch.name }),
      el('small', { textContent: [launch.by, launch.net && when(launch.net), launch.status].filter(Boolean).join(' · ') }), el('br'), count), star);
  }

  function countdown() {
    document.querySelectorAll('[data-net]').forEach((n) => {
      const s = Math.floor((new Date(n.dataset.net) - Date.now()) / 1000);
      n.textContent = s > 0 ? `T- ${Math.floor(s / 86400)}d ${Math.floor(s / 3600) % 24}h ${Math.floor(s / 60) % 60}m ${s % 60}s` : '';
    });
  }

  function calendarLink(pass) {
    const stamp = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AetherOS//EN', 'BEGIN:VEVENT', `UID:${stamp(pass.rise)}@aetheros`, `DTSTAMP:${stamp(Date.now())}`,
      `DTSTART:${stamp(pass.rise)}`, `DTEND:${stamp(pass.set)}`, 'SUMMARY:Space Station overhead',
      'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', 'DESCRIPTION:Space Station overhead', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    return el('a', { textContent: 'Remind me', href: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`, download: 'iss-pass.ics' });
  }

  function passCard() {
    const out = el('div');
    const button = el('button', { className: 'btn', type: 'button', textContent: 'Use my location' });
    const fail = () => out.replaceChildren(note('Location is blocked. Allow it in your browser and try again.'));
    button.onclick = () => {
      if (!navigator.geolocation) return fail();
      navigator.geolocation.getCurrentPosition(async ({ coords }) => {
        out.replaceChildren(note('Calculating… the server can take a minute to wake up.'));
        try {
          const d = await api(`/api/iss/pass/predict?lat=${coords.latitude.toFixed(2)}&lon=${coords.longitude.toFixed(2)}&hours=72`);
          if (d.stale) throw new Error('Live orbit data is unavailable right now. Please try later.');
          out.replaceChildren(...(d.passes.length ? d.passes.slice(0, 3).map((p) => el('div', { className: 'row' },
            el('div', {}, el('b', { textContent: when(p.rise) }), el('small', { textContent: `${Math.round(p.durationSeconds / 60)} min · up to ${Math.round(p.maxElevationDeg)}° · look ${p.direction}` })), calendarLink(p)))
            : [note('No passes above 10° in the next 3 days.')]));
        } catch (err) { out.replaceChildren(note(err.message)); }
      }, fail, { timeout: 15000 });
    };
    return card(el('h3', { textContent: 'Passes over you' }), note('Easiest to see just after sunset or before sunrise.'), el('br'), button, out);
  }

  const VIEWS = {
    home() {
      const first = (user.name || 'there').split(' ')[0];
      const rockValue = el('strong', { textContent: '…' });
      const rockSub = note('Near Earth today');
      const launchValue = el('strong', { textContent: '…' });
      const launchSub = el('small', { textContent: 'Next launch' });
      data.rocks().then((d) => { rockValue.textContent = d.total; rockSub.textContent = `${d.hazardous} potentially hazardous`; facts.rocks = d.total; ticker(); })
        .catch(() => { rockValue.textContent = '—'; });
      data.launches().then(([l]) => {
        launchValue.textContent = l ? new Date(l.net).toLocaleDateString([], { day: 'numeric', month: 'short' }) : '—';
        if (l) { launchSub.textContent = l.by || l.name; facts.launch = l.name.split('|')[0].trim(); ticker(); }
      }).catch(() => { launchValue.textContent = '—'; });
      const s = (key) => { const n = el('strong', { textContent: '—' }); n.dataset.iss = key; return n; };
      return [title(`Hi, ${first}`),
        el('div', { className: 'stats' },
          stat('ISS altitude', s('altitude'), 'Updates every 5 s'), stat('ISS speed', s('velocity'), 'Updates every 5 s'),
          el('div', { className: 'card stat' }, el('p', { textContent: 'Asteroids' }), rockValue, rockSub),
          el('div', { className: 'card stat' }, el('p', { textContent: 'Launch' }), launchValue, launchSub)),
        later(data.history, (h) => [el('h3', { textContent: 'ISS altitude — last 90 minutes' }), ...chart(h, 'km')]),
        later(data.apod, (a) => [a.media_type === 'image' && safeUrl(a.url) ? el('img', { className: 'wide', src: a.url, alt: a.title }) : null,
          el('h3', { textContent: a.title }), note(`${(a.explanation || '').slice(0, 220)}…`),
          el('a', { textContent: 'Open picture of the day ↗', href: safeUrl(a.url), target: '_blank', rel: 'noopener' })].filter(Boolean))];
    },
    iss() {
      const box = el('div', { id: 'map' });
      const cell = (label, key) => { const v = el('strong', { textContent: '—' }); v.dataset.iss = key; return el('div', { className: 'card stat' }, el('p', { textContent: label }), v); };
      setTimeout(() => {
        if (!window.L) return box.replaceChildren(note('The map could not load. Live position is shown below.'));
        map = L.map(box, { zoomControl: false }).setView(iss ? [iss.latitude, iss.longitude] : [0, 0], 3);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map);
        line = L.polyline([], { color: '#14b8a6' }).addTo(map);
        marker = L.marker(iss ? [iss.latitude, iss.longitude] : [0, 0], { icon: L.divIcon({ className: 'iss-dot', iconSize: [18, 18] }) }).addTo(map);
        paintIss();
      });
      return [title('Space Station'), box, el('div', { className: 'stats' }, cell('Latitude', 'latitude'), cell('Longitude', 'longitude'), cell('Altitude', 'altitude'), cell('Speed', 'velocity')), passCard()];
    },
    launches() {
      const search = el('input', { placeholder: 'Search launches…', ariaLabel: 'Search launches' });
      const list = later(data.launches, (all) => {
        const rows = el('div');
        const draw = () => {
          const q = search.value.trim().toLowerCase();
          const found = all.filter((l) => `${l.name} ${l.by}`.toLowerCase().includes(q));
          rows.replaceChildren(...(found.length ? found.map(launchRow) : [note('No launches found.')]));
          countdown();
        };
        search.oninput = draw;
        draw();
        return rows;
      });
      return [title('Launches'), search, list, note('Data: The Space Devs, Launch Library 2')];
    },
    watch() {
      return [title('Watchlist'), later(data.watch, (favs) => {
        if (!favs.length) return note('Tap the star on a launch to save it here.');
        setTimeout(countdown);
        return favs.map((f) => launchRow({ id: f.launchId, name: f.name, net: f.dateUtc, by: f.rocketName }));
      })];
    },
    asteroids() {
      return [title('Asteroid watch'), later(data.rocks, (d) => d.objects.length ? d.objects.map((o) => el('div', { className: 'row' },
        el('div', {}, el('b', { textContent: o.name }), el('small', { textContent: `Up to ${num((o.diameter?.estimated_diameter_max || 0) * 1000)} m · misses by ${num(o.closestApproach?.missDistanceKm || 0)} km` })),
        el('small', { className: o.isHazardous || d.odd.has(o.id) ? 'down' : 'up', textContent: o.isHazardous ? 'Hazardous' : d.odd.has(o.id) ? 'Unusual' : 'Normal' }))) : note('No objects listed today.'))];
    },
    news() {
      return [title('Space news'), later(data.news, (d) => d.articles.map((a) => el('a', { className: 'row', href: safeUrl(a.url), target: '_blank', rel: 'noopener' },
        safeUrl(a.imageUrl) ? el('img', { className: 'thumb', src: a.imageUrl, alt: '', loading: 'lazy' }) : null,
        el('div', { style: 'color:var(--text)' }, el('b', { textContent: a.title }), el('small', { textContent: `${a.newsSite} · ${when(a.publishedAt)}` })))))];
    },
    oracle() {
      const chat = el('div', { className: 'chat' }, el('div', { className: 'msg', textContent: 'I am the Oracle. Ask me anything about space.' }));
      const input = el('input', { placeholder: 'Ask about space…', maxLength: 1000, ariaLabel: 'Message' });
      let session;
      const form = el('form', { className: 'compose' }, input, el('button', { className: 'btn', textContent: 'Send' }));
      form.onsubmit = async (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        const reply = el('div', { className: 'msg', textContent: 'Thinking…' });
        chat.append(el('div', { className: 'msg me', textContent: text }), reply);
        try {
          const d = await api('/api/chatbot', { message: text, sessionId: session });
          session = d.sessionId;
          reply.textContent = d.reply;
        } catch (err) { reply.textContent = err.message; }
        reply.scrollIntoView({ block: 'nearest' });
      };
      return [title('AI Oracle'), card(chat), form];
    },
    moon() {
      const m = moon();
      const rx = Math.abs(Math.cos(2 * Math.PI * m.p)) * 50;
      const waxing = m.p < 0.5;
      const t = document.createElement('template');
      t.innerHTML = `<svg width="190" height="190" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="#1b2b40"/><path d="M60 10 A50 50 0 0 ${waxing ? 1 : 0} 60 110 A${rx} 50 0 0 ${(m.lit > 50) === waxing ? 1 : 0} 60 10Z" fill="#eaf2ff"/></svg>`;
      return [title("Tonight's Moon"), el('div', { className: 'card', style: 'text-align:center' }, t.content.firstChild, el('h3', { textContent: m.name }), note(`${m.lit}% lit`))];
    },
    about() {
      return [title('About AetherOS'), card(note('AetherOS puts space data in one place: the Space Station, rocket launches, near-Earth objects, space news and an AI assistant, on any phone or computer.')),
        card(el('h3', { textContent: 'Data sources' }), note('NASA, wheretheiss.at, Celestrak, Launch Library 2, Spaceflight News and OpenStreetMap.')),
        card(el('h3', { textContent: 'Your location' }), note('Asked only when you press the button. It is sent to the AetherOS server to calculate passes.'))];
    },
    developer() {
      const app = (name, about, url) => card(el('h3', { textContent: name }), note(about), el('a', { textContent: 'Open ↗', href: url, target: '_blank', rel: 'noopener' }));
      return [title('Developer'), el('div', { className: 'card', style: 'text-align:center' },
        el('div', { className: 'avatar', style: 'display:grid;place-items:center;width:84px;height:84px;font-size:28px;margin:0 auto 12px', textContent: 'SN' }),
        el('h3', { textContent: 'Sugata Nayak' }), note('Creator of AetherOS'), el('a', { textContent: 'GitHub ↗', href: 'https://github.com/TECH-SUGATA', target: '_blank', rel: 'noopener' })),
        app('StockVision', 'AI-powered stock market dashboard.', 'https://live-stock-market-dashboard-app.vercel.app/markets'),
        app('Aurevia', 'AI plant therapist.', 'https://aurevia-swart-mu.vercel.app/')];
    },
  };

  // ── Navigation ──
  const TABS = [['home', 'Home', 'home'], ['iss', 'ISS', 'iss'], ['launches', 'Launches', 'rocket'], ['watch', 'Watchlist', 'star'], ['more', 'More', 'more']];
  const MORE = [['asteroids', 'Asteroids', 'rock'], ['news', 'News', 'news'], ['oracle', 'Oracle', 'chat'], ['moon', 'Moon', 'moon'], ['about', 'About', 'info'], ['developer', 'Developer', 'code']];
  let current = 'home';

  function show(name) {
    current = name;
    closeSheet();
    if (map) { map.remove(); map = null; }
    $('view').replaceChildren(...VIEWS[name]());
    const tab = TABS.some(([k]) => k === name) ? name : 'more';
    [...$('tabs').children].forEach((b) => b.classList.toggle('on', b.dataset.view === tab));
    scrollTo(0, 0);
    paintIss();
    countdown();
  }

  const closeSheet = () => { $('sheet').hidden = true; };
  function openSheet(heading, ...kids) {
    $('sheet-title').textContent = heading;
    $('sheet-body').replaceChildren(...kids);
    $('sheet').hidden = false;
  }
  const tile = ([, label, ic], run) => { const b = el('button', { type: 'button' }, icon(ic), el('span', { textContent: label })); b.onclick = run; return b; };
  const tiles = (items, extra = []) => el('div', { className: 'tiles' }, ...items.map((m) => tile(m, () => show(m[0]))), ...extra);

  function openMore() {
    openSheet('More', tiles(MORE, [tile(['', 'Install', 'install'], install), tile(['', 'Sign out', 'out'], signOutNow)]));
  }
  function openSearch() {
    const input = el('input', { placeholder: 'Search sections…', ariaLabel: 'Search sections' });
    const all = [...TABS.slice(0, 4), ...MORE];
    const box = el('div', {}, tiles(all));
    input.oninput = () => box.replaceChildren(tiles(all.filter(([, label]) => label.toLowerCase().includes(input.value.trim().toLowerCase()))));
    input.onkeydown = (e) => { if (e.key === 'Enter') box.querySelector('button')?.click(); };
    openSheet('Search', input, el('br'), el('br'), box);
    input.focus();
  }

  TABS.forEach(([key, label, ic]) => {
    const b = el('button', { type: 'button' }, el('span', {}, icon(ic)), el('span', { textContent: label }));
    b.dataset.view = key;
    b.onclick = () => (key === 'more' ? openMore() : show(key));
    $('tabs').append(b);
  });
  $('search-btn').onclick = openSearch;
  $('avatar').onclick = () => {
    const out = el('button', { className: 'btn', type: 'button', textContent: 'Sign out', style: 'width:100%;margin-top:14px' });
    out.onclick = signOutNow;
    openSheet('Account', el('b', { textContent: user.name }), note(user.email), out);
  };
  $('sheet-close').onclick = closeSheet;
  $('sheet').onclick = (e) => { if (e.target === $('sheet')) closeSheet(); };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
    if (user && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
  });

  function openApp() {
    $('auth').hidden = true;
    $('app').hidden = false;
    $('avatar').textContent = (user.name || user.email).split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    show('home');
    ticker();
    poll();
    setInterval(poll, 5000);
    setInterval(countdown, 1000);
  }

  // ── Install as app ──
  let prompt = null;
  async function install() {
    if (prompt) { const p = prompt; prompt = null; p.prompt(); await p.userChoice; return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    alert(ios ? 'Tap the Share button, then "Add to Home Screen".' : 'Open your browser menu and choose "Install app" or "Add to Home screen". It may already be installed.');
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; });
  document.querySelector('.install').onclick = install;
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) document.querySelector('.install').hidden = true;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  // ── Restore a saved session ──
  (async () => {
    token = store.get('localStorage', 'aether_token') || store.get('sessionStorage', 'aether_token');
    if (!token) return;
    $('keep').checked = Boolean(store.get('localStorage', 'aether_token'));
    setBusy(true, 'Restoring session…');
    try { user = await api('/api/auth/me'); openApp(); } catch (err) {
      if (err.status === 401) { token = null; store.drop('aether_token'); } else message(err.message);
    } finally { setBusy(false); }
  })();
})();
