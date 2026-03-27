import {
  computeWrapped,
  formatNumber,
  parseCsv
} from './analytics.mjs';

/* ===== State ===== */
const state = {
  rows: [],
  wrapped: null,
  selectedYear: null,
  audioStarted: false,
  audioContext: null,
  oscillatorNodes: [],
  swiper: null,
  totalSlides: 0,
  particles: [],
  animationFrame: null
};

/* ===== DOM refs ===== */
const dom = {
  fileInput: document.getElementById('csvInput'),
  yearSelect: document.getElementById('yearSelect'),
  loadSampleBtn: document.getElementById('loadSampleBtn'),
  status: document.getElementById('status'),
  story: document.getElementById('storyRoot'),
  storyMain: document.getElementById('storyMain'),
  audioToggle: document.getElementById('audioToggle'),
  audioIcon: document.getElementById('audioIcon'),
  apiKeyInput: document.getElementById('ebirdApiKey'),
  apiRegionInput: document.getElementById('ebirdRegion'),
  apiFetchBtn: document.getElementById('apiFetchBtn'),
  apiResult: document.getElementById('apiResult'),
  apiToggleBtn: document.getElementById('apiToggleBtn'),
  apiPanel: document.getElementById('apiPanel'),
  apiBody: document.getElementById('apiBody'),
  progressFill: document.getElementById('progressFill'),
  slideCounter: document.getElementById('slideCounter'),
  canvas: document.getElementById('particleCanvas'),
  birdFlock: document.getElementById('birdFlock')
};

/* ===== Utility ===== */
function setStatus(message, isError = false) {
  dom.status.textContent = message;
  dom.status.classList.toggle('error', Boolean(isError));
}

function safeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function countSpan(value, decimals = 0) {
  const numeric = Number(value || 0);
  return `<span class="countup" data-count="${numeric}" data-decimals="${decimals}">${formatNumber(numeric, decimals)}</span>`;
}

/* ===== Bird SVG for slide decoration ===== */
const BIRD_DECO_SVG = `<svg class="slide-bird-deco" viewBox="0 0 80 40" fill="currentColor"><path d="M0 20 Q20 0 40 20 Q60 0 80 20 Q60 10 40 20 Q20 10 0 20Z"/></svg>`;

/* ===== Monthly chart builder ===== */
const MONTH_LABELS = ['J','F','M','A','M','J','J','A','S','O','N','D'];

function monthlyChartHtml(monthly) {
  const maxSpecies = Math.max(...monthly.map(m => m.species), 1);
  const bars = monthly.map((m, i) => {
    const pct = Math.max((m.species / maxSpecies) * 100, 4);
    return `<div class="month-bar-wrap">
      <div class="month-bar" style="height:${pct}%"></div>
      <span class="month-label">${MONTH_LABELS[i]}</span>
    </div>`;
  }).join('');
  return `<div class="monthly-chart">${bars}</div>`;
}

/* ===== Slide builders ===== */
function textSlide({ index, kicker, title, value, sub = '', list = [], extra = '' }) {
  const tone = (index % 10) + 1;
  return `
    <section class="swiper-slide stat-slide tone-${tone}">
      ${BIRD_DECO_SVG}
      <p class="stat-kicker">${safeHtml(kicker)}</p>
      <h2 class="stat-title">${safeHtml(title)}</h2>
      <p class="stat-value">${safeHtml(value)}</p>
      ${sub ? `<p class="stat-sub">${safeHtml(sub)}</p>` : ''}
      ${list.length ? `<ul class="stat-list">${list.map(item => `<li>${safeHtml(item)}</li>`).join('')}</ul>` : ''}
      ${extra}
    </section>`;
}

function countSlide({ index, kicker, title, value, decimals = 0, unit = '', sub = '', extra = '' }) {
  const tone = (index % 10) + 1;
  return `
    <section class="swiper-slide stat-slide tone-${tone}">
      ${BIRD_DECO_SVG}
      <p class="stat-kicker">${safeHtml(kicker)}</p>
      <h2 class="stat-title">${safeHtml(title)}</h2>
      <p class="stat-value">${countSpan(value, decimals)}${unit ? `<span class="stat-unit">${safeHtml(unit)}</span>` : ''}</p>
      ${sub ? `<p class="stat-sub">${safeHtml(sub)}</p>` : ''}
      ${extra}
    </section>`;
}

/* ===== Year dropdown ===== */
function updateYearOptions(years, selectedYear) {
  dom.yearSelect.innerHTML = years
    .map(y => `<option value="${y}" ${y === selectedYear ? 'selected' : ''}>${y}</option>`)
    .join('');
}

/* ===== CountUp animation ===== */
function animateCountups(slideElement) {
  const nodes = Array.from(slideElement.querySelectorAll('.countup'));
  const CountUpCtor = window.countUp && window.countUp.CountUp;

  nodes.forEach((node) => {
    if (node.dataset.animated === '1') return;
    const value = Number(node.dataset.count || '0');
    const decimals = Number(node.dataset.decimals || '0');

    if (CountUpCtor) {
      const counter = new CountUpCtor(node, value, {
        duration: 1.4,
        decimalPlaces: decimals,
        separator: ',',
        useEasing: true
      });
      if (!counter.error) counter.start();
      else node.textContent = formatNumber(value, decimals);
    } else {
      node.textContent = formatNumber(value, decimals);
    }
    node.dataset.animated = '1';
  });
}

function animateActiveSlideCounts() {
  if (!state.swiper) return;
  const active = state.swiper.slides[state.swiper.activeIndex];
  if (active) animateCountups(active);
}

/* ===== Progress + counter ===== */
function updateProgress() {
  if (!state.swiper || !state.totalSlides) return;
  const idx = state.swiper.activeIndex;
  const pct = ((idx + 1) / state.totalSlides) * 100;
  dom.progressFill.style.width = `${pct}%`;
  dom.slideCounter.textContent = `${idx + 1} / ${state.totalSlides}`;
}

/* ===== Swiper ===== */
function ensureSwiper() {
  if (!window.Swiper) return;

  if (!state.swiper) {
    state.swiper = new window.Swiper('#wrappedSwiper', {
      direction: 'horizontal',
      slidesPerView: 1,
      spaceBetween: 0,
      speed: 550,
      grabCursor: true,
      effect: 'creative',
      creativeEffect: {
        prev: { translate: ['-20%', 0, -1], opacity: 0 },
        next: { translate: ['100%', 0, 0], opacity: 1 }
      },
      navigation: {
        nextEl: '.swiper-button-next',
        prevEl: '.swiper-button-prev'
      },
      keyboard: { enabled: true }
    });

    state.swiper.on('slideChangeTransitionEnd', () => {
      animateActiveSlideCounts();
      updateProgress();
    });

    state.swiper.on('slideChange', () => {
      updateProgress();
    });
  } else {
    state.swiper.update();
    state.swiper.slideTo(0, 0);
  }

  animateActiveSlideCounts();
  updateProgress();
}

/* ===== Render wrapped data ===== */
function renderWrapped(wrapped) {
  const topState = wrapped.topStates[0];
  const topCountry = wrapped.topCountries[0];
  const topFamily = wrapped.familyBuckets[0];
  const topMonth = wrapped.monthly.slice().sort((a, b) => b.species - a.species)[0];
  const yr = wrapped.selectedYear;

  const slides = [
    countSlide({
      index: 0,
      kicker: `${yr} Season`,
      title: 'The Flock You Found',
      value: wrapped.totals.species,
      sub: 'unique species crossed your path'
    }),
    countSlide({
      index: 1,
      kicker: 'Field Notes',
      title: 'Lists Submitted',
      value: wrapped.totals.checklists,
      sub: 'checklists filed from the field'
    }),
    countSlide({
      index: 2,
      kicker: 'Every Feather Counted',
      title: 'Wings Tallied',
      value: wrapped.totals.individuals,
      sub: 'individual birds logged'
    }),
    countSlide({
      index: 3,
      kicker: 'On the Move',
      title: 'Trail Miles',
      value: wrapped.totals.distanceKm,
      decimals: 1,
      unit: 'km',
      sub: 'distance covered on checklists'
    }),
    countSlide({
      index: 4,
      kicker: 'Dedication',
      title: 'Longest Streak',
      value: wrapped.streak.length,
      unit: 'days',
      sub: wrapped.streak.length > 0
        ? `${wrapped.streak.startDateLabel} \u2192 ${wrapped.streak.endDateLabel}`
        : 'No streak recorded'
    }),
    countSlide({
      index: 5,
      kicker: 'Golden Hour',
      title: 'Best Birding Day',
      value: wrapped.bestBirdDay.species,
      unit: 'species',
      sub: wrapped.bestBirdDay.dateLabel || 'No date recorded'
    }),
    textSlide({
      index: 6,
      kicker: 'Your Happy Place',
      title: 'Most-Visited Spot',
      value: wrapped.mostFrequentLocation ? wrapped.mostFrequentLocation.location : 'N/A',
      sub: wrapped.mostFrequentLocation
        ? `${formatNumber(wrapped.mostFrequentLocation.checklists)} checklists there`
        : ''
    }),
    textSlide({
      index: 7,
      kicker: 'Home Turf',
      title: 'Top State',
      value: topState ? topState.stateProvince : 'N/A',
      sub: topState ? `${formatNumber(topState.checklists)} checklists` : ''
    }),
    textSlide({
      index: 8,
      kicker: 'Passport Stamps',
      title: 'Top Country',
      value: topCountry ? topCountry.countryName : 'N/A',
      sub: topCountry ? `${formatNumber(topCountry.checklists)} checklists` : ''
    }),
    textSlide({
      index: 9,
      kicker: 'Migration Calendar',
      title: 'Peak Month',
      value: topMonth ? topMonth.month : 'N/A',
      sub: topMonth ? `${formatNumber(topMonth.species)} species spotted` : '',
      extra: monthlyChartHtml(wrapped.monthly)
    }),
    textSlide({
      index: 10,
      kicker: 'Family Reunion',
      title: 'Favourite Bird Clan',
      value: topFamily ? topFamily.group : 'N/A',
      sub: topFamily ? `${formatNumber(topFamily.species)} species in this group` : ''
    }),
    textSlide({
      index: 11,
      kicker: 'Rare Find',
      title: 'Your Rarest Sighting',
      value: wrapped.rarestSpecies ? wrapped.rarestSpecies.commonName : 'N/A',
      sub: wrapped.rarestSpecies
        ? `Only on ${formatNumber(wrapped.rarestSpecies.lifetimeChecklists)} of your lifetime checklists`
        : ''
    }),
    textSlide({
      index: 12,
      kicker: 'Birding Buddy',
      title: 'Most Shared With',
      value: wrapped.sharedBirding.topCollaborator
        ? wrapped.sharedBirding.topCollaborator.name
        : 'Solo explorer',
      sub: wrapped.sharedBirding.topCollaborator
        ? `${formatNumber(wrapped.sharedBirding.topCollaborator.sharedLists)} shared adventures`
        : `${formatNumber(wrapped.sharedBirding.sharedChecklistCount)} shared checklists`
    }),
    countSlide({
      index: 13,
      kicker: 'The Big Picture',
      title: 'Year vs Lifetime',
      value: wrapped.comparisons.checklistShare,
      decimals: 1,
      unit: '%',
      sub: `of your all-time checklists came from ${yr}`
    }),
    textSlide({
      index: 14,
      kicker: 'Stomping Grounds',
      title: 'Top 3 States',
      value: '',
      list: wrapped.topStates
        .slice(0, 3)
        .map(item => `${item.stateProvince} \u2014 ${formatNumber(item.checklists)} checklists`)
    }),
    countSlide({
      index: 15,
      kicker: 'Daily Rhythm',
      title: 'Avg Birds Per Day',
      value: wrapped.totals.avgBirdsPerDay,
      decimals: 1,
      sub: `across ${formatNumber(wrapped.totals.birdDays)} active birding days`
    })
  ];

  state.totalSlides = slides.length;
  dom.story.innerHTML = slides.join('');
  ensureSwiper();
}

/* ===== Refresh data ===== */
function refreshWrapped() {
  if (!state.rows.length) return;

  const wrapped = computeWrapped(state.rows, {
    selectedYear: state.selectedYear
  });

  state.wrapped = wrapped;
  state.selectedYear = wrapped.selectedYear;

  updateYearOptions(wrapped.allYears, wrapped.selectedYear);
  renderWrapped(wrapped);

  setStatus(
    `${wrapped.selectedYear}: ${formatNumber(wrapped.totals.species)} species, ${formatNumber(wrapped.totals.checklists)} checklists`
  );
}

/* ===== File I/O ===== */
async function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

async function loadCsvText(csvText, sourceLabel) {
  try {
    const rows = parseCsv(csvText);
    if (!rows.length) throw new Error('CSV appears empty.');
    state.rows = rows;
    state.selectedYear = null;
    refreshWrapped();
    setStatus(`${sourceLabel} loaded`);
  } catch (error) {
    setStatus(`CSV parse failed: ${error.message}`, true);
  }
}

async function loadSampleCsv() {
  setStatus('Loading demo data\u2026');
  try {
    const response = await fetch('./MyEBirdData.csv');
    if (!response.ok) throw new Error('Sample CSV not found.');
    const csvText = await response.text();
    await loadCsvText(csvText, 'Demo data');
  } catch (error) {
    setStatus(error.message, true);
  }
}

/* ===== Audio ===== */
function startAmbientAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) { setStatus('WebAudio not supported.', true); return; }

  if (!state.audioContext) state.audioContext = new AudioCtx();
  const context = state.audioContext;
  if (context.state === 'suspended') context.resume();

  const master = context.createGain();
  master.gain.value = 0.022;
  master.connect(context.destination);

  const freqs = [220, 293.66, 329.63, 440];
  state.oscillatorNodes = freqs.map((freq, index) => {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = index % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.value = freq;
    gain.gain.value = 0.018;
    osc.connect(gain);
    gain.connect(master);

    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.frequency.value = 0.09 + index * 0.05;
    lfoGain.gain.value = 8 + index * 3;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start();
    osc.start();

    return { osc, gain, lfo, lfoGain };
  });
}

function stopAmbientAudio() {
  state.oscillatorNodes.forEach((node) => {
    node.osc.stop(); node.lfo.stop();
    node.osc.disconnect(); node.gain.disconnect();
    node.lfo.disconnect(); node.lfoGain.disconnect();
  });
  state.oscillatorNodes = [];
}

/* ===== eBird API ===== */
async function fetchEbirdRegionSpecies() {
  const apiKey = dom.apiKeyInput.value.trim();
  const region = dom.apiRegionInput.value.trim().toUpperCase();

  if (!apiKey || !region) {
    dom.apiResult.textContent = 'Provide API key + region.';
    return;
  }
  dom.apiResult.textContent = 'Fetching\u2026';

  try {
    const response = await fetch(
      `https://api.ebird.org/v2/product/spplist/${encodeURIComponent(region)}`,
      { headers: { 'X-eBirdApiToken': apiKey } }
    );
    if (!response.ok) throw new Error(`API failed (${response.status}).`);
    const speciesCodes = await response.json();
    dom.apiResult.textContent = `${region}: ${formatNumber(speciesCodes.length)} species codes`;
  } catch (error) {
    dom.apiResult.textContent = error.message;
  }
}

/* ===== Particle System (feather-like dots) ===== */
function initParticles() {
  const canvas = dom.canvas;
  const ctx = canvas.getContext('2d');
  let w, h;

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  const colors = [
    'rgba(110,231,183,0.4)',
    'rgba(59,130,246,0.3)',
    'rgba(245,158,11,0.25)',
    'rgba(236,72,153,0.2)',
    'rgba(167,139,250,0.3)'
  ];

  const count = Math.min(60, Math.floor(window.innerWidth / 18));
  const particles = [];

  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 2.5 + 0.8,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -Math.random() * 0.4 - 0.1,
      color: colors[Math.floor(Math.random() * colors.length)],
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: Math.random() * 0.02 + 0.005
    });
  }

  function animate() {
    ctx.clearRect(0, 0, w, h);
    for (const p of particles) {
      p.wobble += p.wobbleSpeed;
      p.x += p.vx + Math.sin(p.wobble) * 0.3;
      p.y += p.vy;

      if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
      if (p.x < -10) p.x = w + 10;
      if (p.x > w + 10) p.x = -10;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
    state.animationFrame = requestAnimationFrame(animate);
  }
  animate();
}

/* ===== Flying bird flock ===== */
function initBirdFlock() {
  const birdSvg = `<svg viewBox="0 0 80 40" fill="currentColor" width="100%" height="100%"><path d="M0 20 Q20 0 40 20 Q60 0 80 20 Q60 10 40 20 Q20 10 0 20Z"/></svg>`;
  const flock = dom.birdFlock;
  const birdCount = 6;

  for (let i = 0; i < birdCount; i++) {
    const div = document.createElement('div');
    div.className = 'flock-bird';
    div.innerHTML = birdSvg;
    div.style.top = `${10 + Math.random() * 60}%`;
    div.style.left = '-60px';
    div.style.width = `${20 + Math.random() * 25}px`;
    div.style.animationDuration = `${18 + Math.random() * 25}s`;
    div.style.animationDelay = `${Math.random() * 15}s`;
    const hues = ['#6ee7b7', '#3b82f6', '#f59e0b', '#ec4899', '#a78bfa', '#38bdf8'];
    div.style.color = hues[i % hues.length];
    flock.appendChild(div);
  }
}

/* ===== GSAP entrance ===== */
function initGsapAnimations() {
  if (!window.gsap) return;
  const tl = window.gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.from('.landing-icon', { scale: 0.5, opacity: 0, duration: 0.8, delay: 0.2 })
    .from('.landing-eyebrow', { y: 20, opacity: 0, duration: 0.5 }, '-=0.4')
    .from('.landing-title', { y: 30, opacity: 0, duration: 0.6 }, '-=0.3')
    .from('.landing-sub', { y: 20, opacity: 0, duration: 0.5 }, '-=0.3')
    .from('.landing-controls', { y: 20, opacity: 0, duration: 0.5 }, '-=0.2')
    .from('.landing-year-row', { y: 15, opacity: 0, duration: 0.4 }, '-=0.2')
    .from('.landing-status', { opacity: 0, duration: 0.4 }, '-=0.1');
}

/* ===== Wire inputs ===== */
function wireInputs() {
  dom.fileInput.addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    setStatus(`Parsing ${file.name}\u2026`);
    const text = await readFile(file);
    await loadCsvText(text, file.name);
  });

  dom.loadSampleBtn.addEventListener('click', () => loadSampleCsv());

  dom.yearSelect.addEventListener('change', () => {
    const year = Number.parseInt(dom.yearSelect.value, 10);
    state.selectedYear = Number.isFinite(year) ? year : null;
    refreshWrapped();
  });

  dom.audioToggle.addEventListener('click', () => {
    if (!state.audioStarted) {
      startAmbientAudio();
      dom.audioToggle.classList.add('active');
      state.audioStarted = true;
    } else {
      stopAmbientAudio();
      dom.audioToggle.classList.remove('active');
      state.audioStarted = false;
    }
  });

  dom.apiToggleBtn.addEventListener('click', () => {
    dom.apiPanel.classList.toggle('open');
  });

  dom.apiFetchBtn.addEventListener('click', async () => {
    await fetchEbirdRegionSpecies();
  });
}

/* ===== Init ===== */
function init() {
  wireInputs();
  initParticles();
  initBirdFlock();
  initGsapAnimations();
  loadSampleCsv();
}

init();
