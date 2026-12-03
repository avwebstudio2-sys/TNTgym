/* TNT GYM — interakcije i GSAP animacije */
(function () {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const hasGSAP = typeof window.gsap !== 'undefined';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n) => String(n).replace('.', ',');

  /* ---------- 1. Podaci iz "baze" (admin) ---------- */
  const store = window.TNTStore;
  let data = store.load();

  function applyData() {
    data = store.load();
    const p = data.prices;
    $$('[data-price]').forEach((el) => { el.textContent = p[el.dataset.price]; });
    $$('[data-cardio-diff]').forEach((el) => { el.textContent = p.cardio - p.monthly; });
    $$('[data-hours]').forEach((el) => {
      const h = data.hours[el.dataset.hours];
      el.textContent = `${h.open} – ${h.close}`;
    });
    const sel = $('#f-plan');
    if (sel) {
      sel.options[0].text = `Mjesečna članarina, ${p.monthly} KM`;
      sel.options[1].text = `Mjesečna s kardiom, ${p.cardio} KM`;
      sel.options[2].text = `Dnevni termin, ${p.daily} KM`;
    }
    const sub = $('.hero__sub');
    if (sub) sub.innerHTML = `Fitness klub na dva sprata, Jablanska 185 u Bihaću. Mjesečna članarina ${p.monthly}&nbsp;KM, otvoreno svaki dan.`;

    const notice = $('.notice');
    const dismissed = sessionStorage.getItem('tntgym.notice') === data.notice;
    if (data.notice && data.notice.trim() && !dismissed) {
      $('.notice__text').textContent = data.notice;
      notice.hidden = false;
    } else notice.hidden = true;

    // otvoreno / zatvoreno
    const st = store.status(data);
    const short = $('[data-status]');
    const long = $('[data-status-long]');
    if (st.open) {
      short.textContent = `Otvoreno do ${st.closesAt}`;
      long.textContent = `Otvoreno sada, zatvaramo u ${st.closesAt}`;
    } else {
      short.textContent = `Zatvoreno, otvaramo u ${st.opensAt}`;
      long.textContent = `Sada zatvoreno, otvaramo ${st.before ? 'danas' : 'sutra'} u ${st.opensAt}`;
    }
    short.classList.toggle('is-open', st.open);
    long.classList.toggle('is-open', st.open);
    updateCalc(false);
  }

  /* ---------- 2. Kalkulator članarine (živi element) ---------- */
  const range = $('#visits');
  const cardio = $('#cardio');

  function animateNumber(el, to) {
    if (!el) return;
    const from = parseFloat(el.textContent) || 0;
    if (!hasGSAP || reduce || from === to) { el.textContent = to; return; }
    const o = { v: from };
    gsap.to(o, { v: to, duration: .45, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v); } });
  }

  function updateCalc(animate = true) {
    if (!range) return;
    const p = data.prices;
    const n = +range.value;
    const month = cardio.checked ? p.cardio : p.monthly;
    const day = n * p.daily;
    range.style.setProperty('--p', ((n - range.min) / (range.max - range.min)) * 100 + '%');
    $('#visitsOut').textContent = n;
    const dayEl = $('[data-day-total]');
    const monthEl = $('[data-month-total]');
    if (animate) { animateNumber(dayEl, day); animateNumber(monthEl, month); }
    else { dayEl.textContent = day; monthEl.textContent = month; }

    const breakEven = Math.floor(month / p.daily) + 1;
    let v;
    if (day > month) v = `Za ${n} dolazaka mjesečno štediš ${day - month} KM s mjesečnom članarinom.`;
    else if (day === month) v = `Za ${n} dolazaka cijena je ista. Od ${breakEven}. dolaska mjesečna je jeftinija.`;
    else v = `Za ${n} ${n === 1 ? 'dolazak' : 'dolazaka'} isplati se dnevni termin. Mjesečna se isplati od ${breakEven}. dolaska.`;
    $('[data-verdict]').textContent = v;
    $('.plan--month').classList.toggle('is-better', day > month);
    $('[data-month-btn]').dataset.plan = cardio.checked ? 'cardio' : 'monthly';
  }
  if (range) {
    range.addEventListener('input', () => updateCalc(true));
    cardio.addEventListener('change', () => {
      updateCalc(true);
      if (hasGSAP && !reduce) gsap.fromTo('.plan--month .plan__price', { scale: .94 }, { scale: 1, duration: .6, ease: 'elastic.out(1, .5)', transformOrigin: 'left bottom' });
    });
  }

  /* ---------- 3. Odabir paketa → forma ---------- */
  $$('[data-plan]').forEach((a) => {
    a.addEventListener('click', () => {
      const sel = $('#f-plan');
      if (sel && a.dataset.plan) sel.value = a.dataset.plan;
    });
  });

  /* ---------- 4. Kontakt forma (demo: sprema u localStorage) ---------- */
  const form = $('.coupon');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.name.value.trim();
      const contact = form.contact.value.trim();
      const status = $('.coupon__status');
      let ok = true;
      [form.name, form.contact].forEach((f) => f.classList.remove('is-invalid'));
      if (name.length < 2) { form.name.classList.add('is-invalid'); ok = false; }
      const isMail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
      const isPhone = contact.replace(/\D/g, '').length >= 6;
      if (!isMail && !isPhone) { form.contact.classList.add('is-invalid'); ok = false; }
      if (!ok) {
        status.textContent = 'Upiši ime i ispravan broj telefona ili email.';
        if (hasGSAP && !reduce) gsap.fromTo(form, { x: -8 }, { x: 0, duration: .5, ease: 'elastic.out(1.2, .3)' });
        return;
      }
      store.update((d) => {
        d.messages.unshift({
          id: Date.now(), at: new Date().toISOString(), name, contact,
          plan: form.plan.value, message: form.message.value.trim(), read: false
        });
      });
      const first = name.split(' ')[0];
      status.textContent = `Hvala, ${first}! Poruka je stigla, javit ćemo se danas.`;
      form.reset();
      if (hasGSAP && !reduce) gsap.fromTo(status, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: 'power3.out' });
    });
  }

  /* ---------- 5. Navigacija i meni ---------- */
  const nav = $('.nav');
  const toggle = $('.nav__toggle');
  const menu = $('#menu');
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open));
    toggle.textContent = open ? 'Meni' : 'Zatvori';
    menu.hidden = open;
    nav.classList.add('is-solid');
    if (!open && hasGSAP && !reduce) gsap.from('#menu a', { y: 24, opacity: 0, stagger: .06, duration: .5, ease: 'power3.out' });
  });
  $$('#menu a').forEach((a) => a.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', 'false'); toggle.textContent = 'Meni'; menu.hidden = true;
  }));

  let lastY = 0;
  function onScroll(y) {
    nav.classList.toggle('is-solid', y > 40 || !menu.hidden);
    nav.classList.toggle('is-hidden', y > lastY && y > 400 && menu.hidden);
    lastY = y;
  }

  /* ---------- 6. Indeks prostora s pregledom ---------- */
  const rows = $$('.index__row');
  const frameImgs = $$('.frame__img');
  const cap = $('.frame__cap');
  let current = 0, front = 0, lastTouch = 0;

  function showRow(i, user) {
    if (i === current && !user) return;
    current = i;
    rows.forEach((r, k) => r.classList.toggle('is-active', k === i));
    if (user) lastTouch = Date.now();
    const r = rows[i];
    const back = 1 - front;
    const next = frameImgs[back];
    const prev = frameImgs[front];
    next.src = r.dataset.img;
    next.alt = r.dataset.cap;
    prev.alt = '';
    if (hasGSAP && !reduce) {
      gsap.killTweensOf(frameImgs);
      gsap.set(next, { zIndex: 2 }); gsap.set(prev, { zIndex: 1 });
      gsap.fromTo(next, { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: .5, ease: 'power2.out' });
      gsap.to(prev, { opacity: 0, duration: .5, delay: .1 });
      gsap.fromTo(cap, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .3 });
    } else {
      next.style.opacity = 1; prev.style.opacity = 0;
    }
    cap.textContent = r.dataset.cap;
    front = back;
  }
  rows.forEach((r, i) => {
    const b = $('button', r);
    b.addEventListener('mouseenter', () => showRow(i, true));
    b.addEventListener('focus', () => { $('.index').classList.add('has-focus'); showRow(i, true); });
    b.addEventListener('blur', () => $('.index').classList.remove('has-focus'));
    b.addEventListener('click', () => showRow(i, true));
  });
  $('.frame')?.addEventListener('click', () => showRow((current + 1) % rows.length, true));
  // sam se mijenja dok niko ne pokazuje na red
  setInterval(() => {
    if (Date.now() - lastTouch < 6000) return;
    if ($('.index:hover')) return;
    if (window.innerWidth <= 760) return;
    showRow((current + 1) % rows.length, false);
  }, 3200);

  /* Zarezi na kuponu forme uvijek na liniji perforacije (telefon) */
  const coupon = $('.coupon');
  function placeNotch() {
    if (!coupon) return;
    const left = $('.coupon__left');
    if (window.innerWidth <= 760) coupon.style.setProperty('--cut-y', (left.offsetHeight - 2.5) + 'px');
    else coupon.style.removeProperty('--cut-y');
  }
  placeNotch();
  window.addEventListener('resize', placeNotch);
  if (window.ResizeObserver && coupon) new ResizeObserver(placeNotch).observe($('.coupon__left'));

  $('.notice__close').addEventListener('click', () => {
    sessionStorage.setItem('tntgym.notice', data.notice);
    $('.notice').hidden = true;
  });

  applyData();
  window.addEventListener('storage', applyData); // promjene iz admin panela u drugoj kartici
  $$('[data-count]').forEach((el) => { el.textContent = fmt(el.dataset.count); });

  /* ---------- Bez GSAP-a: stranica radi i dalje ---------- */
  if (!hasGSAP) {
    $('.loader')?.remove();
    document.documentElement.classList.add('is-loaded', 'logo-landed');
    window.addEventListener('scroll', () => onScroll(window.scrollY), { passive: true });
    return;
  }

  /* =========================================================
     GSAP
     ========================================================= */
  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);

  // glatki skrol
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: .11, smoothWheel: true });
    lenis.on('scroll', (e) => { ScrollTrigger.update(); onScroll(e.scroll); });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    window.addEventListener('scroll', () => onScroll(window.scrollY), { passive: true });
  }
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id === '#top' ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { offset: id === '#top' ? 0 : -20, duration: 1.4 });
      else window.scrollTo({ top: target === 0 ? 0 : target.getBoundingClientRect().top + window.scrollY - 20 });
    });
  });

  /* ---------- Loader: logo se puni odozdo ---------- */
  const loader = $('.loader');
  const logoBox = $('.loader__logo');
  const fill = $('.loader__fill');
  const num = $('.loader__num');

  /* Raspored hero stepenica prema stvarnoj visini naslova (niski ekrani, telefon) */
  const heroEl = $('.hero');
  function layoutHero() {
    const head = $('.hero__head');
    const vh = window.innerHeight;
    const tab = parseFloat(getComputedStyle(heroEl).getPropertyValue('--tab')) || 42;
    const mobile = window.innerWidth <= 760;
    const minTop = head.offsetTop + head.offsetHeight + tab + (mobile ? 24 : 32);
    const top = Math.max(vh * (mobile ? .44 : .47), minTop);
    // fotografija ispod stepenica neka ostane vidljiva bar ~28% ekrana
    const off = Math.max(mobile ? 34 : 38, Math.min(mobile ? 46 : 64, (vh * .72 - top) / 4));
    heroEl.style.setProperty('--top', top + 'px');
    heroEl.style.setProperty('--off', off + 'px');
  }
  layoutHero();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layoutHero(); ScrollTrigger.refresh(); });
  ScrollTrigger.addEventListener('refreshInit', layoutHero);

  const hero = {
    name: $('.hero__name'),
    sub: $('.hero__sub'),
    bands: $$('.band:not(.band--front)'),
    front: $('.band--front'),
    media: $('.band__media'),
    img: $('.band__media img'),
    tabFront: $('.tab--front'),
    btn: $('.band__btn')
  };

  let split = null;
  if (window.SplitText && !reduce) {
    split = new SplitText(hero.name, { type: 'chars', charsClass: 'char' });
  }

  function heroIntro() {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    if (split) tl.from(split.chars, { yPercent: 110, opacity: 0, rotate: 6, duration: 1.2, stagger: .05 }, 0);
    tl.from(hero.sub, { y: 24, opacity: 0, duration: 1 }, .35)
      .from(hero.bands.slice().reverse(), { y: 160, duration: 1.1, stagger: .08 }, .15)
      .from(hero.media, { y: 200, duration: 1.2 }, .35)
      .from(hero.img, { scale: 1.3, duration: 1.8 }, .35)
      .from([hero.tabFront, hero.btn], { y: 30, opacity: 0, duration: .8, stagger: .08 }, .7)
      .from(['.nav__links', '.nav__brand span', '.nav__end'], { y: -20, opacity: 0, duration: .8, stagger: .06 }, .3);
    return tl;
  }

  function finishLoader() {
    document.documentElement.classList.add('is-loaded');
    if (lenis) lenis.start();
    heroIntro();
    ScrollTrigger.refresh();
  }

  if (lenis) lenis.stop();
  window.scrollTo(0, 0);
  if (reduce) {
    loader.remove();
    document.documentElement.classList.add('is-loaded', 'logo-landed');
  } else {
    const prog = { v: 0 };
    const paint = () => {
      num.textContent = Math.round(prog.v);
      fill.style.clipPath = `inset(${100 - prog.v}% 0 0 0)`;
    };
    gsap.from(logoBox, { scale: .86, opacity: 0, duration: 1, ease: 'expo.out' });
    gsap.from('.loader__corner', { y: 14, opacity: 0, duration: .7, stagger: .08, delay: .15, ease: 'power3.out' });

    const loaded = new Promise((res) => {
      if (document.readyState === 'complete') res();
      else window.addEventListener('load', res, { once: true });
      setTimeout(res, 3500);
    });
    const firstPart = new Promise((r) => gsap.to(prog, { v: 86, duration: 1.4, ease: 'power2.out', onUpdate: paint, onComplete: r }));

    Promise.all([loaded, firstPart]).then(() => {
      gsap.to(prog, {
        v: 100, duration: .35, ease: 'power1.inOut', onUpdate: paint,
        onComplete: () => {
          // logo sleti na svoje mjesto u navigaciji
          const from = logoBox.getBoundingClientRect();
          const to = $('.nav__brand img').getBoundingClientRect();
          const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
          const dy = (to.top + to.height / 2) - (from.top + from.height / 2);
          loader.style.pointerEvents = 'none';
          gsap.timeline({
            onComplete: () => { document.documentElement.classList.add('logo-landed'); loader.remove(); }
          })
            .to(logoBox, { scale: 1.06, duration: .35, ease: 'power2.out' })
            .to('.loader__corner', { opacity: 0, y: 10, duration: .3 }, '<')
            .to('.loader__base', { opacity: 0, duration: .3 }, '<')
            .to(logoBox, { x: dx, y: dy, scale: to.width / from.width, duration: 1.05, ease: 'expo.inOut' })
            .to(loader, { backgroundColor: 'rgba(13,12,11,0)', duration: .7, ease: 'power2.inOut' }, '<.2')
            .add(finishLoader, '<.15');
        }
      });
    });
  }

  /* ---------- Skrol scene i ulazi ---------- */
  const mm = gsap.matchMedia();

  mm.add({ motion: '(prefers-reduced-motion: no-preference)', mobile: '(max-width: 760px)' }, (ctx) => {
    const { mobile } = ctx.conditions;

    // Hero: fotografija se otvara na cijeli ekran, stepenice odlaze gore
    const ftPx = () => hero.tabFront.offsetTop + hero.tabFront.offsetHeight;
    const side = () => hero.bands[0].offsetLeft;
    gsap.timeline({
      scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=110%', scrub: .6, pin: true, invalidateOnRefresh: true }
    })
      .to('.hero__head', { yPercent: -60, opacity: 0, ease: 'none', duration: .4 }, 0)
      .to(hero.bands, { y: (i) => -(4 - i) * 70 - 120, opacity: 0, stagger: .02, ease: 'none' }, 0)
      .fromTo(hero.media,
        { clipPath: () => `inset(${ftPx()}px ${side()}px 0px ${side()}px)` },
        { clipPath: 'inset(0px 0px 0px 0px)', ease: 'none' }, 0)
      .fromTo(hero.img, { y: () => ftPx() * .5 }, { y: 0, scale: 1.12, ease: 'none' }, 0)
      .to([hero.tabFront, hero.btn], { y: () => -ftPx(), opacity: 0, ease: 'none' }, 0);

    // Uvodna rečenica: riječi se pale kako skroluješ
    if (window.SplitText) {
      const s = new SplitText('.intro__text', { type: 'words', wordsClass: 'word' });
      gsap.fromTo(s.words, { opacity: .14 }, {
        opacity: 1, stagger: .05, ease: 'none',
        scrollTrigger: { trigger: '.intro', start: 'top 75%', end: 'bottom 60%', scrub: true }
      });
    }
    gsap.from('.thumb', {
      scale: 0, rotate: -8, duration: .8, stagger: .15, ease: 'back.out(2)',
      scrollTrigger: { trigger: '.intro', start: 'top 60%' }
    });

    // Ulaz za dijelove svake sekcije
    const groups = [
      ['.space', ['.space .h-sec', '.space__lead', '.index__row', '.space__frame']],
      ['.pricing', ['.pricing__head .h-sec', '.pricing__lead']],
      ['.pricing__fields', ['.plan__name', '.plan__for', '.calc', '.switch', '.plan__incl', '.calc__verdict', '.plan__foot']],
      ['.gear', ['.gear__head > *', '.tile']],
      ['.coach', ['.coach .h-sec', '.coach__lead', '.steps-list li', '.coach__actions']],
      ['.proof', ['.board__tile']],
      ['.contact', ['.coupon', '.coupon__title', '.coupon__left p', '.coupon__right > *']],
      ['.where', ['.where__info > *', '.map']],
      ['.footer', ['.footer__grid > *', '.footer__last > *']]
    ];
    groups.forEach(([trigger, sels]) => {
      const els = sels.flatMap((s) => $$(`${s}`, document)).filter((el) => el.closest(trigger));
      if (!els.length) return;
      gsap.from(els, {
        y: 28, opacity: 0, duration: .9, ease: 'power3.out', stagger: .07,
        scrollTrigger: { trigger, start: 'top 78%', once: true }
      });
    });

    // Polja članarine ulaze sa strana
    gsap.from('.plan--day', { xPercent: mobile ? 0 : -12, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.pricing__fields', start: 'top 80%', once: true } });
    gsap.from('.plan--month', { xPercent: mobile ? 0 : 12, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.pricing__fields', start: 'top 80%', once: true } });

    // Fotografije u pločicama: blagi zum
    $$('.tile__box img').forEach((img) => {
      gsap.from(img, { scale: 1.25, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: img, start: 'top 88%', once: true } });
    });

    // Trener: stepenice paralaksa
    gsap.fromTo('.coach__media img', { yPercent: -12 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: '.coach', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.from('.coach__media', {
      y: 80, opacity: 0, duration: 1.3, ease: 'expo.out',
      scrollTrigger: { trigger: '.coach', start: 'top 75%', once: true }
    });

    // Brojke se odbrojavaju
    $$('[data-count]').forEach((el) => {
      const to = parseFloat(el.dataset.count);
      const dec = +(el.dataset.dec || 0);
      const o = { v: 0 };
      gsap.to(o, {
        v: to, duration: 1.6, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        onUpdate: () => { el.textContent = fmt(o.v.toFixed(dec)); }
      });
    });

    // Kartica forme se lagano okrene na ulazu
    gsap.from('.coupon', { rotate: -2.5, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.contact', start: 'top 78%', once: true } });

    // Mapa: lagani paralaks
    gsap.fromTo('.map iframe', { scale: 1.08 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.map', start: 'top bottom', end: 'bottom 60%', scrub: true } });

    // Footer: blokovi slova rastu iz poda
    gsap.from('.mark span:not(.mark__gap)', {
      scaleY: 0, transformOrigin: '50% 100%', stagger: .06, ease: 'none',
      scrollTrigger: { trigger: '.footer', start: 'top 95%', end: 'top 30%', scrub: .8 }
    });
    gsap.from('.mark span', {
      color: 'transparent', duration: .01,
      scrollTrigger: { trigger: '.footer', start: 'top 40%', once: true }
    });
  });

  // Magnetna dugmad (samo miš)
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce) {
    $$('.btn, .coupon__submit').forEach((b) => {
      const xTo = gsap.quickTo(b, 'x', { duration: .4, ease: 'power3.out' });
      const yTo = gsap.quickTo(b, 'y', { duration: .4, ease: 'power3.out' });
      b.addEventListener('mousemove', (e) => {
        const r = b.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * .18);
        yTo((e.clientY - r.top - r.height / 2) * .3);
      });
      b.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
    });
  }

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
