/* TNT GYM — admin panel (demo, bez baze: sve ide u localStorage preko TNTStore) */
(function () {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const store = window.TNTStore;
  const G = window.gsap;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DAY = 86400000;
  const PLAN = { monthly: 'Mjesečna', cardio: 'Mjesečna + kardio', daily: 'Dnevni termin', coach: 'Personalni / online' };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DAYS = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'];
  const MONTHS = ['januar', 'februar', 'mart', 'april', 'maj', 'juni', 'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar'];
  const p2 = (x) => String(x).padStart(2, '0');
  // 'YYYY-MM-DD' kao lokalni datum (ne UTC)
  const toDate = (v) => {
    if (v instanceof Date) return v;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); }
    return new Date(v);
  };
  const dateBs = (v) => { const d = toDate(v); return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}.`; };
  const timeBs = (v) => { const d = toDate(v); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const longBs = (d) => `${DAYS[d.getDay()][0].toUpperCase() + DAYS[d.getDay()].slice(1)}, ${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}.`;
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const expires = (m) => { const d = toDate(m.start); d.setDate(d.getDate() + 30); return d; };
  const daysLeft = (m) => Math.round((expires(m) - today0()) / DAY);

  /* ---------- Prijava (demo) ---------- */
  const SKEY = 'tntgym.admin';
  function enter(user, animate) {
    $('#login').hidden = true;
    $('#app').hidden = false;
    $('[data-user]').textContent = user;
    renderAll();
    if (animate && G && !reduce) {
      G.from('.side', { x: -40, opacity: 0, duration: .6, ease: 'power3.out' });
      G.from('.view.is-active > *', { y: 20, opacity: 0, duration: .6, stagger: .06, ease: 'power3.out', delay: .1 });
    }
  }
  $('#loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = $('#l-user').value.trim() || 'recepcija';
    sessionStorage.setItem(SKEY, user);
    enter(user, true);
  });
  $('#logout').addEventListener('click', () => {
    sessionStorage.removeItem(SKEY);
    $('#app').hidden = true;
    $('#login').hidden = false;
  });
  if (G && !reduce) G.from('.login__card > *', { y: 18, opacity: 0, duration: .6, stagger: .06, ease: 'power3.out' });

  /* ---------- Navigacija između pogleda ---------- */
  function show(view) {
    $$('.side__nav button').forEach((b) => b.classList.toggle('is-active', b.dataset.view === view));
    $$('.view').forEach((v) => v.classList.toggle('is-active', v.dataset.view === view));
    renderAll();
    if (G && !reduce) G.from(`.view[data-view="${view}"] > *`, { y: 16, opacity: 0, duration: .45, stagger: .05, ease: 'power3.out' });
  }
  $$('.side__nav button').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));

  /* ---------- Toast ---------- */
  let toastT;
  function toast(msg) {
    const t = $('.toast');
    t.textContent = msg; t.hidden = false;
    if (G && !reduce) G.fromTo(t, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: .35, ease: 'power3.out' });
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.hidden = true; }, 2600);
  }

  function countTo(el, to) {
    if (!G || reduce) { el.textContent = to; return; }
    const o = { v: parseFloat(el.textContent) || 0 };
    G.to(o, { v: to, duration: .7, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v); } });
  }

  /* ---------- Pregled ---------- */
  function renderOverview(d) {
    $('[data-today]').textContent = longBs(new Date());
    const active = d.members.filter((m) => m.paid && daysLeft(m) >= 0);
    const expiring = d.members.filter((m) => daysLeft(m) >= 0 && daysLeft(m) <= 7).sort((a, b) => daysLeft(a) - daysLeft(b));
    const t0 = today0().getTime();
    const visitsToday = d.visits.filter((v) => new Date(v.at).getTime() >= t0);
    const from30 = Date.now() - 30 * DAY;
    const revenue =
      d.members.filter((m) => m.paid && toDate(m.start).getTime() >= from30).reduce((s, m) => s + d.prices[m.plan], 0) +
      d.visits.filter((v) => new Date(v.at).getTime() >= from30).length * d.prices.daily;

    countTo($('[data-kpi="active"]'), active.length);
    countTo($('[data-kpi="expiring"]'), expiring.length);
    countTo($('[data-kpi="visits"]'), visitsToday.length);
    countTo($('[data-kpi="revenue"]'), revenue);

    $('[data-visits]').innerHTML = visitsToday.slice().reverse().map((v) =>
      `<li><span>${esc(v.name)} · ${d.prices.daily} KM</span><span class="when">${timeBs(v.at)}</span></li>`).join('');
    $('[data-visits-empty]').hidden = visitsToday.length > 0;

    $('[data-expiring]').innerHTML = expiring.map((m) =>
      `<li><span>${esc(m.name)}</span><span class="when">${daysLeft(m) === 0 ? 'ističe danas' : `još ${daysLeft(m)} ${daysLeft(m) === 1 ? 'dan' : 'dana'}`}</span></li>`).join('');
    $('[data-expiring-empty]').hidden = expiring.length > 0;

    const counts = [
      ['Mjesečna', d.members.filter((m) => m.plan === 'monthly').length],
      ['Mjesečna + kardio', d.members.filter((m) => m.plan === 'cardio').length]
    ];
    const max = Math.max(1, ...counts.map((c) => c[1]));
    $('[data-bars]').innerHTML = counts.map(([n, c]) =>
      `<div class="bar"><span>${n}</span><div class="bar__track"><div class="bar__fill" style="width:${(c / max) * 100}%"></div></div><span class="bar__val">${c}</span></div>`).join('');
    if (G && !reduce) G.from('.bar__fill', { scaleX: 0, duration: .8, ease: 'power3.out', stagger: .1 });
  }

  $('#addVisit').addEventListener('click', () => {
    store.update((d) => d.visits.push({ id: Date.now(), at: new Date().toISOString(), name: 'Gost' }));
    renderAll();
    toast('Dnevni termin dodan.');
  });

  /* ---------- Članovi ---------- */
  function renderMembers(d) {
    const q = ($('#search').value || '').toLowerCase().trim();
    const list = d.members.filter((m) => m.name.toLowerCase().includes(q))
      .sort((a, b) => daysLeft(a) - daysLeft(b));
    $('[data-members]').innerHTML = list.map((m) => {
      const left = daysLeft(m);
      const expCls = left < 0 ? 'exp-past' : left <= 7 ? 'exp-soon' : '';
      const status = left < 0 ? ['Isteklo', 'is-expired'] : m.paid ? ['Plaćeno', 'is-paid'] : ['Nije plaćeno', ''];
      return `<tr data-id="${m.id}">
        <td>${esc(m.name)}</td>
        <td>${PLAN[m.plan]} · ${d.prices[m.plan]} KM</td>
        <td>${dateBs(m.start)}</td>
        <td class="${expCls}">${dateBs(expires(m))}</td>
        <td><button type="button" class="pill ${status[1]}" data-act="pay" title="Promijeni status plaćanja">${status[0]}</button></td>
        <td><div class="actions"><button type="button" data-act="renew">Produži 30 dana</button><button type="button" class="danger" data-act="del">Obriši</button></div></td>
      </tr>`;
    }).join('');
    $('[data-members-empty]').hidden = list.length > 0;
  }
  $('#search').addEventListener('input', () => renderMembers(store.load()));
  $('[data-members]').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = +btn.closest('tr').dataset.id;
    const act = btn.dataset.act;
    if (act === 'del' && !confirm('Obrisati ovog člana iz demo liste?')) return;
    store.update((d) => {
      const m = d.members.find((x) => x.id === id);
      if (!m) return;
      if (act === 'pay') m.paid = !m.paid;
      if (act === 'renew') { m.start = store.localDate(); m.paid = true; }
      if (act === 'del') d.members = d.members.filter((x) => x.id !== id);
    });
    renderAll();
    toast(act === 'pay' ? 'Status plaćanja promijenjen.' : act === 'renew' ? 'Članarina produžena za 30 dana.' : 'Član obrisan.');
  });
  $('#m-start').value = store.localDate();
  $('#addMember').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#m-name').value.trim();
    if (!name) return;
    store.update((d) => d.members.push({ id: Date.now(), name, plan: $('#m-plan').value, start: $('#m-start').value, paid: true }));
    $('#m-name').value = '';
    renderAll();
    toast(`${name} je dodan/a kao član.`);
    const row = $(`[data-members] tr:first-child`);
    if (G && !reduce && row) G.from('[data-members] tr', { opacity: 0, x: -10, stagger: .02, duration: .3 });
  });

  /* ---------- Poruke ---------- */
  function renderMessages(d) {
    const unread = d.messages.filter((m) => !m.read).length;
    const badge = $('[data-unread]');
    badge.textContent = unread; badge.hidden = unread === 0;
    $('[data-msgs]').innerHTML = d.messages.map((m) => `
      <li class="msg ${m.read ? '' : 'is-new'}" data-id="${m.id}">
        <div class="msg__top"><span class="msg__name">${esc(m.name)}</span><span class="msg__meta">${dateBs(m.at)} u ${timeBs(m.at)}</span></div>
        <p class="msg__meta">${esc(m.contact)} · zanima ga/je: ${PLAN[m.plan] || m.plan}</p>
        ${m.message ? `<p>${esc(m.message)}</p>` : ''}
        <div class="msg__actions">
          ${m.read ? '' : '<button type="button" class="linkbtn" data-act="read">Označi kao pročitano</button>'}
          <button type="button" class="linkbtn" data-act="del">Obriši</button>
        </div>
      </li>`).join('');
    $('[data-msgs-empty]').hidden = d.messages.length > 0;
  }
  $('[data-msgs]').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = +btn.closest('.msg').dataset.id;
    store.update((d) => {
      if (btn.dataset.act === 'read') { const m = d.messages.find((x) => x.id === id); if (m) m.read = true; }
      else d.messages = d.messages.filter((x) => x.id !== id);
    });
    renderAll();
  });

  /* ---------- Postavke ---------- */
  function fillSettings(d) {
    const f = $('#settings');
    f.monthly.value = d.prices.monthly; f.cardio.value = d.prices.cardio; f.daily.value = d.prices.daily;
    f.weekOpen.value = d.hours.week.open; f.weekClose.value = d.hours.week.close;
    f.sunOpen.value = d.hours.sun.open; f.sunClose.value = d.hours.sun.close;
    f.notice.value = d.notice || '';
  }
  $('#settings').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    store.update((d) => {
      d.prices = { monthly: +f.monthly.value || 0, cardio: +f.cardio.value || 0, daily: +f.daily.value || 0 };
      d.hours = { week: { open: f.weekOpen.value, close: f.weekClose.value }, sun: { open: f.sunOpen.value, close: f.sunClose.value } };
      d.notice = f.notice.value.trim();
    });
    $('.saved').textContent = 'Sačuvano. Osvježi stranicu da vidiš promjene.';
    setTimeout(() => { $('.saved').textContent = ''; }, 3500);
    renderAll();
    toast('Promjene sačuvane.');
  });
  $('#resetAll').addEventListener('click', () => {
    if (!confirm('Vratiti sve demo podatke na početne? Poruke i promjene će se obrisati.')) return;
    store.reset();
    renderAll();
    toast('Demo podaci vraćeni na početne.');
  });

  /* ---------- Sve ---------- */
  function renderAll() {
    const d = store.load();
    renderOverview(d);
    renderMembers(d);
    renderMessages(d);
    fillSettings(d);
  }
  window.addEventListener('storage', () => { if (!$('#app').hidden) renderAll(); });

  const saved = sessionStorage.getItem(SKEY);
  if (saved) enter(saved, false);
})();
