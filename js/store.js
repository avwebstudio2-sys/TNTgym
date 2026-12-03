/* TNT GYM — zajednička demo "baza" (localStorage).
   Stranica čita cijene, radno vrijeme i obavijest odavde; admin panel ih mijenja.
   U pravoj verziji ovo zamjenjuje API / baza podataka. */
(function () {
  const KEY = 'tntgym.v1';

  // demo datumi relativno na danas, da primjer uvijek izgleda svježe
  function daysAgo(n) {
    const d = new Date(); d.setDate(d.getDate() - n);
    const p = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function todayAt(h, m) {
    const d = new Date(); d.setHours(h, m, 0, 0);
    return d.toISOString();
  }

  const defaults = {
    prices: { monthly: 40, cardio: 45, daily: 5 },
    hours: {
      week: { open: '08:00', close: '22:00' }, // pon–sub
      sun: { open: '09:00', close: '21:00' }   // ned
    },
    notice: '',
    messages: [],
    members: [
      { id: 1, name: 'Amar Kovačević', plan: 'cardio', start: daysAgo(3), paid: true },
      { id: 2, name: 'Lejla Mehić', plan: 'monthly', start: daysAgo(9), paid: true },
      { id: 3, name: 'Edin Hadžić', plan: 'monthly', start: daysAgo(31), paid: false },
      { id: 4, name: 'Selma Ibrahimpašić', plan: 'cardio', start: daysAgo(25), paid: true },
      { id: 5, name: 'Haris Begić', plan: 'monthly', start: daysAgo(28), paid: true },
      { id: 6, name: 'Amra Dizdarević', plan: 'monthly', start: daysAgo(6), paid: true },
      { id: 7, name: 'Tarik Mušić', plan: 'cardio', start: daysAgo(14), paid: false },
      { id: 8, name: 'Nermin Alić', plan: 'monthly', start: daysAgo(18), paid: true },
      { id: 9, name: 'Ajla Hodžić', plan: 'cardio', start: daysAgo(1), paid: true },
      { id: 10, name: 'Mirza Kadić', plan: 'monthly', start: daysAgo(22), paid: true }
    ],
    visits: [
      { id: 101, at: todayAt(9, 15), name: 'Gost' },
      { id: 102, at: todayAt(11, 40), name: 'Gost' }
    ]
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return clone(defaults);
      const data = JSON.parse(raw);
      return Object.assign(clone(defaults), data, {
        prices: Object.assign({}, defaults.prices, data.prices),
        hours: Object.assign({}, defaults.hours, data.hours)
      });
    } catch (e) {
      return clone(defaults);
    }
  }

  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* privatni mod */ }
    return data;
  }

  function update(fn) {
    const data = load();
    fn(data);
    return save(data);
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    return load();
  }

  /* Je li teretana sada otvorena? Vraća { open, closesAt, opensAt } */
  function status(data, now) {
    data = data || load();
    now = now || new Date();
    const day = now.getDay(); // 0 = nedjelja
    const h = day === 0 ? data.hours.sun : data.hours.week;
    const toMin = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
    const cur = now.getHours() * 60 + now.getMinutes();
    const open = cur >= toMin(h.open) && cur < toMin(h.close);
    let next;
    if (!open && cur < toMin(h.open)) next = h.open;
    else {
      const tomorrow = (day + 1) % 7;
      next = (tomorrow === 0 ? data.hours.sun : data.hours.week).open;
    }
    return { open, closesAt: h.close, opensAt: next, before: cur < toMin(h.open) };
  }

  window.TNTStore = { localDate: () => daysAgo(0), load, save, update, reset, status, defaults: clone(defaults) };
})();
