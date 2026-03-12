import {
  computeWrapped,
  formatDistanceKm,
  formatNumber,
  formatPercent,
  parseCsv
} from './analytics.mjs';

const state = {
  rows: [],
  wrapped: null,
  selectedYear: null,
  audioStarted: false,
  audioContext: null,
  oscillatorNodes: [],
  scrollObserver: null
};

const dom = {
  fileInput: document.getElementById('csvInput'),
  yearSelect: document.getElementById('yearSelect'),
  loadSampleBtn: document.getElementById('loadSampleBtn'),
  status: document.getElementById('status'),
  story: document.getElementById('storyRoot'),
  progressBar: document.getElementById('scrollProgress'),
  birdfield: document.getElementById('birdfield'),
  audioToggle: document.getElementById('audioToggle'),
  apiKeyInput: document.getElementById('ebirdApiKey'),
  apiRegionInput: document.getElementById('ebirdRegion'),
  apiFetchBtn: document.getElementById('apiFetchBtn'),
  apiResult: document.getElementById('apiResult')
};

function setStatus(message, isError = false) {
  dom.status.textContent = message;
  dom.status.classList.toggle('error', Boolean(isError));
}

function templateCard(id, kicker, title, body, rightHtml = '') {
  return `
    <section class="story-card" id="${id}">
      <div class="card-main">
        <p class="kicker">${kicker}</p>
        <h2>${title}</h2>
        <p>${body}</p>
      </div>
      <div class="card-aside">${rightHtml}</div>
    </section>
  `;
}

function chartBars(items, getValue, formatter = (v) => formatNumber(v), maxBars = 12) {
  if (!items.length) {
    return '<p class="muted">No data yet.</p>';
  }

  const selected = items.slice(0, maxBars);
  const max = Math.max(...selected.map(getValue), 1);

  return `
    <div class="bars">${selected
      .map((item) => {
        const value = getValue(item);
        const pct = Math.max(2, (value / max) * 100);
        return `
          <div class="bar-row">
            <span>${item.label}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
            <b>${formatter(value)}</b>
          </div>
        `;
      })
      .join('')}</div>
  `;
}

function updateYearOptions(years, selectedYear) {
  dom.yearSelect.innerHTML = years
    .map(
      (year) =>
        `<option value="${year}" ${year === selectedYear ? 'selected' : ''}>${year}</option>`
    )
    .join('');
}

function renderWrapped(wrapped) {
  const monthlyBars = chartBars(
    wrapped.monthly.map((month) => ({ label: month.month, ...month })),
    (item) => item.species,
    (value) => `${value} spp`
  );

  const stateBars = chartBars(
    wrapped.topStates.map((item) => ({ label: item.stateProvince, ...item })),
    (item) => item.checklists,
    (value) => `${value} lists`,
    8
  );

  const familyBars = chartBars(
    wrapped.familyBuckets.map((item) => ({ label: item.group, ...item })),
    (item) => item.sightings,
    (value) => `${value} list hits`,
    8
  );

  const countryChips = wrapped.topCountries
    .map(
      (country) => `
      <div class="chip">
        <span>${country.countryName}</span>
        <b>${country.checklists} lists</b>
      </div>
    `
    )
    .join('');

  const lifetimeDelta = `
    <div class="delta-grid">
      <div><span>Checklist Share</span><b>${formatPercent(
        wrapped.comparisons.checklistShare
      )}</b></div>
      <div><span>Bird Count Share</span><b>${formatPercent(
        wrapped.comparisons.individualShare
      )}</b></div>
      <div><span>Distance Share</span><b>${formatPercent(
        wrapped.comparisons.distanceShare
      )}</b></div>
      <div><span>Year Rank (checklists)</span><b>${wrapped.comparisons.checklistPercentile
        ? `Top ${formatPercent(wrapped.comparisons.checklistPercentile)}`
        : 'N/A'}</b></div>
    </div>
  `;

  const rareBirdHtml = wrapped.rarestSpecies
    ? `
      <div class="rare-panel">
        <h3>${wrapped.rarestSpecies.commonName}</h3>
        <p><i>${wrapped.rarestSpecies.scientificName}</i></p>
        <p>${wrapped.rarestSpecies.interpretation}</p>
      </div>
    `
    : '<p class="muted">No rarity signal found for the selected year.</p>';

  const bestLocation = wrapped.mostFrequentLocation
    ? `
      <div class="location-stat">
        <h3>${wrapped.mostFrequentLocation.location}</h3>
        <p>${formatNumber(wrapped.mostFrequentLocation.checklists)} checklists</p>
        <p>${formatNumber(wrapped.mostFrequentLocation.species)} species there</p>
      </div>
    `
    : '<p class="muted">No frequent location identified.</p>';

  const weekdayName = wrapped.topWeekDay ? wrapped.topWeekDay.dayName : 'N/A';

  dom.story.innerHTML = `
    ${templateCard(
      'card-overview',
      `${wrapped.selectedYear} Flight Log`,
      `${formatNumber(wrapped.totals.species)} species. ${formatNumber(
        wrapped.totals.checklists
      )} checklists.`,
      `You logged ${formatNumber(
        wrapped.totals.individuals
      )} birds across ${formatDistanceKm(wrapped.totals.distanceKm)} in ${wrapped.totals.birdDays} birding days.`,
      `<div class="stat-grid"><div><span>Avg birds/day</span><b>${formatNumber(
        wrapped.totals.avgBirdsPerDay,
        1
      )}</b></div><div><span>Birding day</span><b>${weekdayName}</b></div></div>`
    )}

    ${templateCard(
      'card-seasonality',
      'Seasonal Pulse',
      'Your species curve by month. Watch how spring and migration seasons shape your year.',
      monthlyBars
    )}

    ${templateCard(
      'card-streak',
      'Streak Engine',
      wrapped.streak.length
        ? `Longest birding streak: ${wrapped.streak.length} days (${wrapped.streak.startDateLabel} to ${wrapped.streak.endDateLabel}).`
        : 'No streak detected in this year.',
      `<div class="stat-grid"><div><span>Best bird day</span><b>${wrapped.bestBirdDay.dateLabel || 'N/A'}</b></div><div><span>Species that day</span><b>${formatNumber(
        wrapped.bestBirdDay.species
      )}</b></div><div><span>Most lists in one day</span><b>${formatNumber(
        wrapped.mostChecklistsDay.checklists
      )}</b></div></div>`
    )}

    ${templateCard(
      'card-map',
      'Ground Coverage',
      'States and provinces where your checklists were concentrated.',
      stateBars
    )}

    ${templateCard(
      'card-countries',
      'Passport of Birds',
      'Country-level breakdown of where you observed birds this year.',
      `<div class="chips">${countryChips}</div>`
    )}

    ${templateCard(
      'card-location',
      'Home Turf',
      'Your most frequented location and why it became your anchor hotspot.',
      bestLocation
    )}

    ${templateCard(
      'card-families',
      'Bird Clans',
      'Ducks, raptors, shorebirds, and more grouped from your species names.',
      familyBars
    )}

    ${templateCard(
      'card-rare',
      'Rarity Radar',
      'A personal rarity is a species that appears on very few of your lifetime checklists.',
      rareBirdHtml
    )}

    ${templateCard(
      'card-social',
      'Flock Mode',
      `${formatNumber(
        wrapped.sharedBirding.sharedChecklistCount
      )} checklists were shared with other observers in ${wrapped.selectedYear}.`,
      `<div class="stat-grid"><div><span>Average group size</span><b>${formatNumber(
        wrapped.sharedBirding.averageGroupSize,
        1
      )}</b></div><div><span>Most shared with</span><b>${
        wrapped.sharedBirding.topCollaborator
          ? `${wrapped.sharedBirding.topCollaborator.name} (${wrapped.sharedBirding.topCollaborator.sharedLists})`
          : 'Unknown in export'
      }</b></div></div><p class="muted small">${wrapped.sharedBirding.note}</p>`
    )}

    ${templateCard(
      'card-lifetime',
      'Year vs Lifetime',
      `${wrapped.selectedYear} compared with all years in your export archive.`,
      lifetimeDelta
    )}
  `;

  wireScrollCards();
}

function refreshWrapped() {
  if (!state.rows.length) {
    return;
  }

  const wrapped = computeWrapped(state.rows, {
    selectedYear: state.selectedYear
  });
  state.wrapped = wrapped;
  state.selectedYear = wrapped.selectedYear;

  updateYearOptions(wrapped.allYears, wrapped.selectedYear);
  renderWrapped(wrapped);

  setStatus(
    `Loaded ${formatNumber(wrapped.observations.length)} observations and ${formatNumber(
      wrapped.totals.checklists
    )} checklists for ${wrapped.selectedYear}.`
  );
}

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
    if (!rows.length) {
      throw new Error('CSV appears to be empty.');
    }
    state.rows = rows;
    state.selectedYear = null;
    refreshWrapped();
    setStatus(
      `${sourceLabel}: ${formatNumber(state.wrapped.observations.length)} observations, ${formatNumber(
        state.wrapped.totals.checklists
      )} checklists in ${state.wrapped.selectedYear}.`
    );
  } catch (error) {
    setStatus(`Failed to parse CSV: ${error.message}`, true);
  }
}

async function loadSampleCsv() {
  setStatus('Loading sample CSV...');
  try {
    const response = await fetch('./MyEBirdData.csv');
    if (!response.ok) {
      throw new Error('Sample CSV not found in project root.');
    }
    const csvText = await response.text();
    await loadCsvText(csvText, 'Sample file');
  } catch (error) {
    setStatus(error.message, true);
  }
}

function wireInputs() {
  dom.fileInput.addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }
    setStatus(`Parsing ${file.name}...`);
    const text = await readFile(file);
    await loadCsvText(text, file.name);
  });

  dom.loadSampleBtn.addEventListener('click', () => {
    loadSampleCsv();
  });

  dom.yearSelect.addEventListener('change', () => {
    const year = Number.parseInt(dom.yearSelect.value, 10);
    state.selectedYear = Number.isFinite(year) ? year : null;
    refreshWrapped();
  });

  dom.audioToggle.addEventListener('click', () => {
    if (!state.audioStarted) {
      startAmbientAudio();
      dom.audioToggle.textContent = 'Mute Ambient';
      state.audioStarted = true;
      return;
    }
    stopAmbientAudio();
    dom.audioToggle.textContent = 'Play Ambient';
    state.audioStarted = false;
  });

  dom.apiFetchBtn.addEventListener('click', async () => {
    await fetchEbirdRegionSpecies();
  });
}

function wireScrollCards() {
  const cards = Array.from(document.querySelectorAll('.story-card'));

  if (state.scrollObserver) {
    state.scrollObserver.disconnect();
  }

  state.scrollObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
        }
      });
    },
    {
      threshold: 0.45
    }
  );

  cards.forEach((card) => state.scrollObserver.observe(card));
}

function animateBirdfield() {
  const birdNodes = Array.from(dom.birdfield.querySelectorAll('.bird'));

  function frame() {
    const scrollMax = document.body.scrollHeight - window.innerHeight;
    const progress = scrollMax > 0 ? window.scrollY / scrollMax : 0;
    dom.progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`;

    birdNodes.forEach((node, index) => {
      const speed = Number.parseFloat(node.dataset.speed || '1');
      const wobble = Math.sin(progress * Math.PI * 4 + index) * 8;
      node.style.transform = `translate3d(${wobble}px, ${-(progress * 140 * speed)}px, 0) rotate(${wobble * 0.3}deg)`;
      node.style.opacity = `${0.15 + Math.abs(Math.sin(progress * 3 + index)) * 0.5}`;
    });

    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
}

function startAmbientAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    setStatus('WebAudio not supported on this browser.', true);
    return;
  }

  if (!state.audioContext) {
    state.audioContext = new AudioCtx();
  }

  const context = state.audioContext;
  if (context.state === 'suspended') {
    context.resume();
  }

  const master = context.createGain();
  master.gain.value = 0.025;
  master.connect(context.destination);

  const freqs = [220, 293.66, 329.63, 440];
  state.oscillatorNodes = freqs.map((freq, idx) => {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.value = freq;
    gain.gain.value = 0.02;
    osc.connect(gain);
    gain.connect(master);

    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.frequency.value = 0.08 + idx * 0.04;
    lfoGain.gain.value = 8 + idx * 4;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    lfo.start();
    osc.start();

    return { osc, gain, lfo, lfoGain };
  });
}

function stopAmbientAudio() {
  state.oscillatorNodes.forEach((node) => {
    node.osc.stop();
    node.lfo.stop();
    node.osc.disconnect();
    node.gain.disconnect();
    node.lfo.disconnect();
    node.lfoGain.disconnect();
  });
  state.oscillatorNodes = [];
}

async function fetchEbirdRegionSpecies() {
  const apiKey = dom.apiKeyInput.value.trim();
  const region = dom.apiRegionInput.value.trim().toUpperCase();

  if (!apiKey || !region) {
    dom.apiResult.textContent = 'Provide both API key and region code (e.g. US-TX).';
    return;
  }

  dom.apiResult.textContent = 'Fetching eBird region species list...';

  try {
    const response = await fetch(
      `https://api.ebird.org/v2/product/spplist/${encodeURIComponent(region)}`,
      {
        headers: {
          'X-eBirdApiToken': apiKey
        }
      }
    );

    if (!response.ok) {
      throw new Error(`eBird API request failed (${response.status}).`);
    }

    const speciesCodes = await response.json();
    dom.apiResult.textContent = `Region ${region} has ${formatNumber(
      speciesCodes.length
    )} species codes in eBird's list.`;
  } catch (error) {
    dom.apiResult.textContent = error.message;
  }
}

function init() {
  wireInputs();
  animateBirdfield();
  loadSampleCsv();
}

init();
