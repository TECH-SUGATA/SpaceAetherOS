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
    next: '<path d="M9 5l7 7-7 7"/>',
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
  const message = (text, ok) => { $('auth-message').textContent = text || ''; $('auth-message').classList.toggle('ok', Boolean(ok)); };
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
    $('forgot').hidden = signup;
    setBusy(false);
  };
  $('eye').onclick = () => {
    const show = $('password').type === 'password';
    $('password').type = show ? 'text' : 'password';
    $('eye').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  };

  // ── Forgot password: Firebase emails a reset link ──
  // Match how the server stores addresses (Gmail ignores dots and +tags)
  const cleanEmail = (address) => {
    let [name, domain] = address.trim().toLowerCase().split('@');
    if (domain === 'googlemail.com') domain = 'gmail.com';
    if (domain === 'gmail.com') name = name.split('+')[0].replaceAll('.', '');
    return `${name}@${domain}`;
  };
  const resetNote = (text, ok) => { $('reset-message').textContent = text || ''; $('reset-message').classList.toggle('ok', Boolean(ok)); };
  const showReset = (on) => {
    $('auth-form').hidden = on;
    document.querySelector('.switch').hidden = on;
    $('reset-form').hidden = !on;
    $('auth-title').textContent = on ? 'Reset password' : 'Welcome back';
    $('auth-sub').textContent = on ? 'We will email you a reset link.' : 'Log in to your AetherOS account.';
    resetNote('');
  };
  $('forgot').onclick = () => { $('reset-email').value = $('email').value; message(''); showReset(true); };
  $('reset-back').onclick = () => { $('email').value = $('reset-email').value; showReset(false); };
  $('reset-form').onsubmit = async (e) => {
    e.preventDefault();
    if ($('reset-submit').disabled) return;
    const email = $('reset-email').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return resetNote('Enter a valid email address.');
    if (!window.Aether.sendReset) return resetNote('Still loading. Try again in a moment.');
    $('reset-submit').disabled = true;
    resetNote('Please wait…', true);
    try {
      const data = await api('/api/auth/forgot-password', { email });
      await window.Aether.sendReset(data.email);
      resetNote('If this email has an account, a reset link is on its way. Check spam too, then log in with your new password.', true);
    } catch (err) { resetNote(err.message); } finally { $('reset-submit').disabled = false; }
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
      if (!window.Aether.logIn) throw new Error('Still loading. Try again in a moment.');
      if (signup) {
        await window.Aether.signUp(name, email, password);
        $('switch').onclick();
        $('password').value = '';
        return message('Account created. Open the link we emailed you (check spam), then log in.', true);
      }
      const forms = [...new Set([email, cleanEmail(email)])];
      let data = null;
      for (const form of forms) data = data || await window.Aether.logIn(form, password);
      if (!data) {
        // Accounts made before the move to Firebase
        data = await api('/api/auth/login', { email, password }).catch((err) => {
          throw err.status === 401 ? new Error('Wrong email or password. Try "Forgot password".') : err;
        });
      }
      signedIn(data);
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
  let map = null;
  let marker = null;
  let footprint = null;
  let orbit = null;
  let night = null;
  let follow = true;
  let home = null;
  let homeLine = null;
  let lastDraw = 0;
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
    } catch { iss = null; }
    $('live').textContent = iss ? 'Live' : 'Offline';
    $('live').classList.toggle('off', !iss);
    ticker();
    paintIss();
  }

  function paintIss() {
    document.querySelectorAll('[data-iss]').forEach((n) => {
      const k = n.dataset.iss;
      n.textContent = !iss ? '—' : k === 'velocity' ? `${num(iss.velocity)} km/h` : k === 'altitude' ? `${num(iss.altitude, 1)} km`
        : k === 'visibility' ? (iss.visibility === 'eclipsed' ? "In Earth's shadow" : 'In sunlight')
        : k === 'distance' ? (home ? `${num(distanceKm(home, [iss.latitude, iss.longitude]))} km` : 'Tap ◎')
        : `${num(iss[k], 2)}°`;
    });
    if (!map || !iss) return;
    const here = [iss.latitude, iss.longitude];
    marker.setLatLng(here);
    footprint.setLatLng(here).setRadius(((iss.footprint || 4500) / 2) * 1000);
    if (home) homeLine.setLatLngs([home, here]);
    if (follow) map.panTo(here, { animate: true });
    if (Date.now() - lastDraw > 60000) { lastDraw = Date.now(); drawOrbit(); drawNight(); }
  }

  // ── Orbit maths (runs on the phone, so it needs no server) ──
  const tle = () => once('tle', () => getJson(`${ISS}/tles`).then((t) => {
    if (!window.satellite) throw new Error('The orbit library did not load.');
    return satellite.twoline2satrec(t.line1, t.line2);
  }));
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;
  function distanceKm([a, b], [c, d]) {
    const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  // Sub-solar point, good to about a degree: enough for a night shadow and twilight
  function sunAt(date) {
    const days = date.getTime() / 86400000 - 10957.5;
    const g = rad(357.529 + 0.98560028 * days);
    const L = rad(280.459 + 0.98564736 * days + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
    const e = rad(23.439);
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    const gmst = (18.697374558 + 24.06570982441908 * days) % 24;
    const lon = ((deg(ra) - gmst * 15 + 540) % 360) - 180;
    return { lat: deg(dec), lon };
  }
  function sunElevation(date, lat, lon) {
    const s = sunAt(date);
    return deg(Math.asin(Math.sin(rad(lat)) * Math.sin(rad(s.lat)) + Math.cos(rad(lat)) * Math.cos(rad(s.lat)) * Math.cos(rad(lon - s.lon))));
  }
  function drawNight() {
    if (!map) return;
    const sun = sunAt(new Date());
    const dec = rad(Math.abs(sun.lat) < 0.1 ? 0.1 : sun.lat);
    const edge = [];
    for (let x = -180; x <= 180; x += 3) edge.push([deg(Math.atan(-Math.cos(rad(x - sun.lon)) / Math.tan(dec))), x]);
    const pole = sun.lat > 0 ? -90 : 90;
    night.setLatLngs([...edge, [pole, 180], [pole, -180]]);
  }
  async function drawOrbit() {
    try {
      const satrec = await tle();
      if (!map) return;
      const track = (from, to) => {
        const parts = [[]];
        let last = null;
        for (let m = from; m <= to; m += 1) {
          const t = new Date(Date.now() + m * 60000);
          const { position } = satellite.propagate(satrec, t);
          if (!position) continue;
          const g = satellite.eciToGeodetic(position, satellite.gstime(t));
          const pt = [deg(g.latitude), deg(g.longitude)];
          if (last !== null && Math.abs(pt[1] - last) > 180) parts.push([]);
          last = pt[1];
          parts.at(-1).push(pt);
        }
        return parts;
      };
      orbit.past.setLatLngs(track(-45, 0));
      orbit.next.setLatLngs(track(0, 93));
    } catch { /* the live marker still works without the orbit line */ }
  }

  async function predictPasses(lat, lon) {
    const satrec = await tle();
    const observer = { latitude: rad(lat), longitude: rad(lon), height: 0 };
    const passes = [];
    let p = null;
    for (let s = 0; s <= 5 * 86400 && passes.length < 6; s += 20) {
      const t = new Date(Date.now() + s * 1000);
      const { position } = satellite.propagate(satrec, t);
      if (!position) continue;
      const look = satellite.ecfToLookAngles(observer, satellite.eciToEcf(position, satellite.gstime(t)));
      const up = deg(look.elevation);
      if (up >= 10) {
        p ??= { rise: t, max: 0, visible: false, dir: 0 };
        p.set = t;
        if (up > p.max) { p.max = up; p.dir = deg(look.azimuth); }
        // Visible when your sky is dark while the station is still in sunlight
        const sun = sunAt(t);
        const gmst = satellite.gstime(t);
        const sub = satellite.eciToGeodetic(position, gmst);
        const r = Math.hypot(position.x, position.y, position.z);
        const angle = Math.acos(Math.sin(sub.latitude) * Math.sin(rad(sun.lat)) + Math.cos(sub.latitude) * Math.cos(rad(sun.lat)) * Math.cos(sub.longitude - rad(sun.lon)));
        const sunlit = angle < Math.PI / 2 || r * Math.sin(angle) > 6371;
        if (sunlit && sunElevation(t, lat, lon) < -6) p.visible = true;
      } else if (p) { passes.push(p); p = null; }
    }
    return passes;
  }

  function locate() {
    return new Promise((resolve, reject) => {
      const fail = () => reject(new Error('Location is blocked. Allow it in your browser and try again.'));
      if (!navigator.geolocation) return fail();
      navigator.geolocation.getCurrentPosition(({ coords }) => resolve([coords.latitude, coords.longitude]), fail, { timeout: 15000 });
    });
  }

  function buildMap(box) {
    if (!window.L) return box.replaceChildren(note('The map could not load. Live position is shown below.'));
    const start = iss ? [iss.latitude, iss.longitude] : [20, 0];
    map = L.map(box, { zoomControl: false, worldCopyJump: true, minZoom: 1 }).setView(start, 3);
    const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
    const layers = {
      Satellite: L.tileLayer(`${esri}World_Imagery/MapServer/tile/{z}/{y}/{x}`, { attribution: 'Imagery © Esri', maxZoom: 17 }),
      Dark: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', className: 'dark-tiles' }),
      Streets: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }),
    };
    layers.Satellite.addTo(map);
    L.control.layers(layers, null, { position: 'topright' }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    night = L.polygon([], { stroke: false, fillColor: '#000814', fillOpacity: 0.45, interactive: false }).addTo(map);
    orbit = {
      past: L.polyline([], { color: '#94a3b8', weight: 2, dashArray: '4 6' }).addTo(map),
      next: L.polyline([], { color: '#2dd4bf', weight: 3 }).addTo(map),
    };
    footprint = L.circle(start, { radius: 2250000, color: '#2dd4bf', weight: 1, fillOpacity: 0.08, interactive: false }).addTo(map);
    homeLine = L.polyline([], { color: '#f59e0b', weight: 1.5, dashArray: '2 6' }).addTo(map);
    marker = L.marker(start, { icon: L.divIcon({ className: 'iss-pin', html: '🛰️', iconSize: [40, 40] }) }).addTo(map);
    map.on('dragstart', () => { follow = false; document.querySelector('[data-follow]')?.classList.remove('on'); });
    if (home) L.circleMarker(home, { radius: 7, color: '#fff', fillColor: '#f59e0b', fillOpacity: 1 }).addTo(map);
    lastDraw = 0;
    paintIss();
  }

  function mapTools(wrap) {
    const tool = (label, text, run) => {
      const b = el('button', { type: 'button', textContent: text, ariaLabel: label, title: label });
      b.onclick = () => run(b);
      return b;
    };
    const followButton = tool('Follow the station', '🛰️', (b) => { follow = !follow; b.classList.toggle('on', follow); paintIss(); });
    followButton.dataset.follow = '1';
    followButton.classList.toggle('on', follow);
    return el('div', { className: 'map-tools' }, followButton,
      tool('Show my location', '◎', async () => {
        try {
          home = await locate();
          L.circleMarker(home, { radius: 7, color: '#fff', fillColor: '#f59e0b', fillOpacity: 1 }).addTo(map);
          follow = false;
          followButton.classList.remove('on');
          paintIss();
          if (iss) map.fitBounds([home, [iss.latitude, iss.longitude]], { padding: [50, 50], maxZoom: 5 });
        } catch (err) { alert(err.message); }
      }),
      tool('Full screen', '⛶', () => { wrap.classList.toggle('full'); setTimeout(() => map.invalidateSize(), 100); }));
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

  const compass = (a) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(a / 45) % 8];

  function passCard() {
    const out = el('div');
    const button = el('button', { className: 'btn', type: 'button', textContent: 'Use my location' });
    button.onclick = async () => {
      out.replaceChildren(note('Calculating…'));
      try {
        home = await locate();
        const passes = await predictPasses(...home);
        out.replaceChildren(...(passes.length ? passes.map((p) => el('div', { className: 'row' },
          el('div', {}, el('b', { textContent: when(p.rise) }),
            el('small', { textContent: `${Math.max(1, Math.round((p.set - p.rise) / 60000))} min · up to ${Math.round(p.max)}° · look ${compass(p.dir)}` }), el('br'),
            el('small', { className: p.visible ? 'up' : '', textContent: p.visible ? '👁 Visible to the eye' : 'Too bright or in shadow to see' })), calendarLink(p)))
          : [note('No passes above 10° in the next 5 days.')]));
      } catch (err) { out.replaceChildren(note(err.message)); }
    };
    return card(el('h3', { textContent: 'Passes over you' }), note('Calculated on your device for the next 5 days. Your location is not uploaded.'), el('br'), button, out);
  }

  // ── Instant answers: live facts the Oracle can give without waiting for the server ──
  async function instant(text) {
    const q = text.toLowerCase().replace(/[?.!]/g, '').trim();
    if (/^(hi|hello|hey|namaste)$/.test(q)) return `Hello ${(user.name || '').split(' ')[0]}! Ask me about the Space Station, the Moon, launches or anything in space.`;
    if (/where.*(iss|station)|(iss|station).*(now|position|location|speed|altitude|high|fast)/.test(q) && iss) {
      return `Right now the ISS is at ${num(iss.latitude, 2)}°, ${num(iss.longitude, 2)}°, about ${num(iss.altitude)} km up, moving at ${num(iss.velocity)} km/h. Open the ISS tab to see it on the map.`;
    }
    if (/(moon).*(phase|today|tonight)|(phase|today|tonight).*moon/.test(q)) return `Tonight's Moon is a ${moon().name}, about ${moon().lit}% lit.`;
    if (/next.*(launch|rocket)/.test(q)) {
      const [l] = await data.launches().catch(() => []);
      if (l) return `The next launch listed is ${l.name} by ${l.by || 'an unknown provider'}, on ${when(l.net)}.`;
    }
    return null;
  }

  const QUIZ = [
    ['Which planet is closest to the Sun?', ['Mercury', 'Venus', 'Mars'], 0],
    ['About how long does the ISS take to circle Earth?', ['90 minutes', '12 hours', '24 hours'], 0],
    ['Which planet has the Great Red Spot?', ['Saturn', 'Jupiter', 'Neptune'], 1],
    ['Who was the first human in space?', ['Neil Armstrong', 'Rakesh Sharma', 'Yuri Gagarin'], 2],
    ['Which Indian mission landed near the Moon\'s south pole in 2023?', ['Chandrayaan-3', 'Mangalyaan', 'Aditya-L1'], 0],
    ['What is the largest planet?', ['Saturn', 'Earth', 'Jupiter'], 2],
    ['Sunlight takes about how long to reach Earth?', ['8 seconds', '8 minutes', '8 hours'], 1],
    ['Which planet spins on its side?', ['Uranus', 'Venus', 'Mercury'], 0],
  ];
  const GRAVITY = [['Mercury', 0.38], ['Venus', 0.91], ['Moon', 0.166], ['Mars', 0.38], ['Jupiter', 2.53], ['Saturn', 1.07], ['Uranus', 0.89], ['Neptune', 1.14]];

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
      const wrap = el('div', { className: 'map-wrap' }, box);
      wrap.append(mapTools(wrap));
      const cell = (label, key) => { const v = el('strong', { textContent: '—' }); v.dataset.iss = key; return el('div', { className: 'card stat' }, el('p', { textContent: label }), v); };
      follow = true;
      wrap.querySelector('[data-follow]').classList.add('on');
      setTimeout(() => buildMap(box));
      return [title('Space Station'), wrap, note('Solid line: the next orbit. Dashed: the last 45 minutes. Shaded: night. Circle: where the station is above the horizon.'),
        el('div', { className: 'stats' }, cell('Latitude', 'latitude'), cell('Longitude', 'longitude'), cell('Altitude', 'altitude'), cell('Speed', 'velocity'), cell('Station is', 'visibility'), cell('From you', 'distance')), passCard()];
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
      const chat = el('div', { className: 'chat' });
      const bubble = (text, mine) => {
        const b = el('div', { className: mine ? 'msg me' : 'msg', textContent: text });
        chat.append(b);
        b.scrollIntoView({ block: 'nearest' });
        return b;
      };
      const input = el('input', { placeholder: 'Ask about space…', maxLength: 1000, ariaLabel: 'Message' });
      let session;
      const ask = async (text) => {
        bubble(text, true);
        const quick = await instant(text);
        if (quick) return bubble(quick);
        const reply = bubble('Thinking…');
        const began = Date.now();
        const timer = setInterval(() => {
          const s = Math.round((Date.now() - began) / 1000);
          reply.textContent = s < 20 ? `Thinking… ${s}s` : `Still working… ${s}s`;
        }, 1000);
        try {
          const d = await api('/api/chatbot', { message: text, sessionId: session });
          session = d.sessionId;
          reply.textContent = d.reply;
          if (window.speechSynthesis) {
            const speak = el('button', { type: 'button', className: 'speak', textContent: '🔊 Listen' });
            speak.onclick = () => { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(d.reply)); };
            reply.append(el('br'), speak);
          }
        } catch (err) { reply.textContent = err.message; } finally { clearInterval(timer); }
        reply.scrollIntoView({ block: 'nearest' });
      };
      const form = el('form', { className: 'compose' }, input, el('button', { className: 'btn', textContent: 'Send' }));
      form.onsubmit = (e) => {
        e.preventDefault();
        const text = input.value.trim();
        input.value = '';
        if (text) ask(text);
      };
      const chips = el('div', { className: 'chips' }, ...['Where is the ISS now?', "What is tonight's Moon phase?", 'When is the next launch?', 'Explain black holes simply'].map((q) => {
        const b = el('button', { type: 'button', textContent: q });
        b.onclick = () => ask(q);
        return b;
      }));
      // The first reply is ready as soon as the page opens
      bubble(`Hello ${(user.name || '').split(' ')[0]}! I am the Oracle. ${iss ? `The ISS is ${num(iss.altitude)} km up right now. ` : ''}Tonight's Moon is ${moon().lit}% lit. What would you like to know?`);
      api('/api/iss/position').catch(() => {}); // wakes a sleeping server before the first question
      return [title('AI Oracle'), card(chat), chips, form];
    },
    sky() {
      const out = card(note('Use your location to check whether tonight is good for stargazing.'));
      const button = el('button', { className: 'btn', type: 'button', textContent: 'Check my sky' });
      button.onclick = async () => {
        out.replaceChildren(note('Checking…'));
        try {
          const [lat, lon] = await locate();
          const w = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&hourly=cloud_cover,temperature_2m&forecast_days=2&timeformat=unixtime`);
          const hours = w.hourly.time.map((t, i) => ({ t: new Date(t * 1000), cloud: w.hourly.cloud_cover[i], temp: w.hourly.temperature_2m[i] }))
            .filter((h) => h.t > Date.now() - 3600000 && h.t < Date.now() + 20 * 3600000 && sunElevation(h.t, lat, lon) < -12).slice(0, 12);
          if (!hours.length) throw new Error('No dark hours found in the next 20 hours.');
          const cloud = hours.reduce((a, h) => a + h.cloud, 0) / hours.length;
          const score = Math.round(Math.max(0, 100 - cloud * 0.85 - moon().lit * 0.15));
          out.replaceChildren(el('div', { className: 'stat' }, el('p', { textContent: 'Stargazing score tonight' }), el('strong', { textContent: `${score} / 100` }),
            el('small', { textContent: score > 70 ? 'Great night. Go outside!' : score > 40 ? 'Fair. Wait for gaps in the cloud.' : 'Poor. Try another night.' })),
            ...hours.map((h) => el('div', { className: 'row' }, el('div', {}, el('b', { textContent: h.t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })),
              el('small', { textContent: `${h.cloud}% cloud · ${Math.round(h.temp)}°C` }))));
        } catch (err) { out.replaceChildren(note(err.message)); }
      };
      return [title('Sky tonight'), button, out, note('Weather: Open-Meteo.com. The score uses cloud cover and Moon brightness.')];
    },
    quiz() {
      let i = 0;
      let score = 0;
      const box = card();
      const best = Number(store.get('localStorage', 'ax_quiz')) || 0;
      const draw = () => {
        if (i === QUIZ.length) {
          store.set('localStorage', 'ax_quiz', String(Math.max(score, best)));
          const again = el('button', { className: 'btn', type: 'button', textContent: 'Play again' });
          again.onclick = () => show('quiz');
          return box.replaceChildren(el('h3', { textContent: `You scored ${score} of ${QUIZ.length}` }), note(`Best: ${Math.max(score, best)}`), again);
        }
        const [question, options, answer] = QUIZ[i];
        const buttons = options.map((text, n) => {
          const b = el('button', { type: 'button', className: 'option', textContent: text });
          b.onclick = () => {
            if (n === answer) score += 1;
            buttons.forEach((x, k) => { x.disabled = true; if (k === answer) x.classList.add('right'); });
            if (n !== answer) b.classList.add('wrong');
            setTimeout(() => { i += 1; draw(); }, 900);
          };
          return b;
        });
        box.replaceChildren(note(`Question ${i + 1} of ${QUIZ.length}`), el('h3', { textContent: question }), ...buttons);
      };
      draw();
      return [title('Space quiz'), box];
    },
    weight() {
      const input = el('input', { type: 'number', min: 1, max: 500, placeholder: 'Your weight in kg', ariaLabel: 'Your weight in kilograms' });
      const out = el('div', { className: 'stats' });
      input.oninput = () => {
        const kg = Number(input.value);
        out.replaceChildren(...(kg > 0 ? GRAVITY.map(([name, g]) => el('div', { className: 'card stat' }, el('p', { textContent: name }), el('strong', { textContent: `${num(kg * g, 1)} kg` }))) : []));
      };
      return [title('Weight on other worlds'), input, note('What a bathroom scale set for Earth would read.'), out];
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
        card(el('h3', { textContent: 'Data sources' }), note('NASA, wheretheiss.at, Launch Library 2, Spaceflight News, Open-Meteo, OpenStreetMap and Esri.')),
        card(el('h3', { textContent: 'Your location' }), note('Asked only when you press a button. Passes are calculated on your device. Sky tonight sends a rounded location to Open-Meteo.'))];
    },
    developer() {
      const link = (text, href, cls) => el('a', { textContent: text, href, className: cls, ...(href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener' }) });
      const chips = (list) => el('div', { className: 'dev-chips' }, ...list.map((t) => el('span', { textContent: t })));
      const block = (heading, ...kids) => card(el('h3', { textContent: heading }), ...kids);
      const win = (ic, text) => el('div', { className: 'card dev-win' }, icon(ic), el('span', { textContent: text }));
      const app = (name, about, url) => block(name, note(about), link('Open ↗', url));
      return [title('Developer'), el('div', { className: 'dev' },
        el('div', { className: 'card dev-hero' },
          el('img', { className: 'dev-photo', src: 'developer.jpg', alt: 'Sugata Nayak speaking at a podium', width: 180, height: 180 }),
          el('h3', { textContent: 'Sugata Nayak' }),
          el('p', { className: 'dev-role', textContent: 'AI/ML Engineer · Full Stack Developer' }),
          note("I build intelligent, user-friendly apps that solve real problems. I'm a B.Tech CSE (AI) student at the Institute of Engineering & Management, Kolkata, working with LLMs, machine learning and full-stack development."),
          el('div', { className: 'dev-links' },
            link('GitHub', 'https://github.com/TECH-SUGATA', 'btn'),
            link('LinkedIn', 'https://linkedin.com/in/sugata-nayak-343099322', 'btn outline'),
            link('Email', 'mailto:sugatanayak65@gmail.com', 'btn outline'))),
        el('h3', { textContent: 'Highlights' }),
        el('div', { className: 'dev-grid' },
          win('code', 'GSSoC 2026 Contributor, AI/Agents Track'),
          win('star', 'Google Student Ambassador 2026'),
          win('orbit', 'Microsoft Certified: Azure AI Apps and Agents Developer'),
          win('rocket', 'Oracle Certified Foundations Associate')),
        block('Core skills', chips(['Python', 'LLM Apps', 'Machine Learning', 'React', 'Node.js', 'FastAPI'])),
        block('About this app', note('Creator of AetherOS, an app that shows live space data such as the Space Station, launches, asteroids and space news, and answers space questions with an AI assistant.')),
        block('Used to build this app', chips(['HTML', 'CSS', 'JavaScript', 'Node.js', 'Express', 'MongoDB', 'Mongoose', 'Socket.io', 'Firebase Auth', 'JWT', 'Google Gemini', 'Leaflet', 'satellite.js', 'PWA', 'Vercel', 'Render'])),
        el('h3', { textContent: 'My other apps' }),
        el('div', { className: 'dev-grid' },
          app('StockVision', 'AI-powered stock market dashboard.', 'https://live-stock-market-dashboard-app.vercel.app/markets'),
          app('Aurevia', 'AI plant therapist.', 'https://aurevia-swart-mu.vercel.app/')),
        el('p', { className: 'muted dev-foot', textContent: 'Designed and developed by Sugata Nayak' }))];
    },
  };

  // ── Navigation ──
  const TABS = [['home', 'Home', 'home'], ['iss', 'ISS', 'iss'], ['launches', 'Launches', 'rocket'], ['watch', 'Watchlist', 'star'], ['more', 'More', 'more']];
  const MORE = [['sky', 'Sky tonight', 'moon'], ['quiz', 'Quiz', 'star'], ['weight', 'My weight', 'rock'], ['asteroids', 'Asteroids', 'rock'], ['news', 'News', 'news'], ['oracle', 'Oracle', 'chat'], ['moon', 'Moon', 'moon'], ['about', 'About', 'info'], ['developer', 'Developer', 'code']];
  let current = 'home';

  function show(name) {
    current = name;
    closeSheet();
    window.speechSynthesis?.cancel();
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

  // About, Developer and Log out are list rows under the tiles
  const menuRow = (ic, label, sub, run, extra = '') => {
    const b = el('button', { type: 'button', className: `menu-row ${extra}` }, icon(ic),
      el('span', {}, el('b', { textContent: label }), el('small', { textContent: sub })), icon('next'));
    b.onclick = run;
    return b;
  };
  function openMore() {
    const listed = ['about', 'developer'];
    openSheet('More',
      tiles(MORE.filter(([key]) => !listed.includes(key)), [tile(['', 'Install', 'install'], install)]),
      el('div', { className: 'menu-list' },
        menuRow('info', 'About', 'What this app does', () => show('about')),
        menuRow('code', 'Developer', 'Who made it', () => show('developer')),
        menuRow('out', 'Log out', 'Sign out of your account', signOutNow, 'danger')));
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
