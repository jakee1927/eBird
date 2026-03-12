const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
];

const COUNTRY_NAMES = {
  US: 'United States',
  MX: 'Mexico',
  CA: 'Canada',
  CR: 'Costa Rica',
  CO: 'Colombia',
  EC: 'Ecuador',
  PE: 'Peru',
  CL: 'Chile',
  BR: 'Brazil',
  AR: 'Argentina',
  GB: 'United Kingdom',
  ES: 'Spain',
  FR: 'France',
  PT: 'Portugal'
};

function safeNumber(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const cleaned = String(value).trim();
  if (!cleaned) {
    return null;
  }
  if (cleaned.toUpperCase() === 'X') {
    return null;
  }
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDate(dateStr) {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function parseCsv(csvText) {
  const rows = [];
  let current = '';
  let row = [];
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const char = csvText[i];
    const next = csvText[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      row.push(current);
      current = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') {
        i += 1;
      }
      if (current.length > 0 || row.length > 0) {
        row.push(current);
        rows.push(row);
      }
      row = [];
      current = '';
      continue;
    }

    current += char;
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  if (!rows.length) {
    return [];
  }

  const headers = rows[0].map((value) => value.trim());
  return rows.slice(1).map((values) => {
    const item = {};
    headers.forEach((header, index) => {
      item[header] = values[index] === undefined ? '' : values[index].trim();
    });
    return item;
  });
}

function toObservation(raw) {
  const date = raw.Date || '';
  const year = date ? Number.parseInt(date.slice(0, 4), 10) : null;
  const month = date ? Number.parseInt(date.slice(5, 7), 10) - 1 : null;
  const dayOfWeek = date ? new Date(`${date}T12:00:00`).getDay() : null;
  const submissionId = raw['Submission ID'] || '';
  const stateProvince = raw['State/Province'] || '';
  const [countryCode, stateCode] = stateProvince.split('-');
  const countNumber = safeNumber(raw.Count);

  return {
    submissionId,
    commonName: raw['Common Name'] || 'Unknown species',
    scientificName: raw['Scientific Name'] || 'Unknown',
    taxonomicOrder: safeNumber(raw['Taxonomic Order']) || 0,
    countNumber,
    countRaw: raw.Count || '',
    stateProvince,
    countryCode: countryCode || '??',
    stateCode: stateCode || '',
    county: raw.County || '',
    locationId: raw['Location ID'] || '',
    location: raw.Location || 'Unknown location',
    lat: safeNumber(raw.Latitude),
    lng: safeNumber(raw.Longitude),
    date,
    time: raw.Time || '',
    year,
    month,
    dayOfWeek,
    protocol: raw.Protocol || '',
    durationMin: safeNumber(raw['Duration (Min)']),
    allObsReported: raw['All Obs Reported'] === '1',
    distanceKm: safeNumber(raw['Distance Traveled (km)']),
    areaHa: safeNumber(raw['Area Covered (ha)']),
    observerCount: safeNumber(raw['Number of Observers']) || 1,
    breedingCode: raw['Breeding Code'] || '',
    checklistComments: raw['Checklist Comments'] || '',
    observationDetails: raw['Observation Details'] || ''
  };
}

function classifyBirdGroup(commonName) {
  const name = commonName.toLowerCase();

  const groupTests = [
    {
      label: 'Ducks & Waterfowl',
      test:
        /(duck|goose|swan|teal|scoter|merganser|wigeon|canvasback|gadwall|shoveler|mallard|eider|pochard|coot)/
    },
    {
      label: 'Raptors',
      test: /(hawk|eagle|falcon|owl|vulture|harrier|osprey|kite|caracara)/
    },
    {
      label: 'Shorebirds',
      test:
        /(sandpiper|plover|avocet|stilt|dowitcher|godwit|snipe|turnstone|oystercatcher|phalarope|curlew|willet)/
    },
    {
      label: 'Waders',
      test: /(heron|egret|ibis|bittern|crane|rail|gallinule|limpkin|flamingo)/
    },
    {
      label: 'Seabirds & Gulls',
      test: /(gull|tern|pelican|cormorant|loon|grebe|auklet|shearwater|petrel|jaeger|booby)/
    },
    {
      label: 'Woodland Birds',
      test: /(woodpecker|jay|crow|raven|nuthatch|wren|warbler|vireo|thrush|titmouse|chickadee|kinglet)/
    },
    {
      label: 'Sparrows & Finches',
      test: /(sparrow|finch|bunting|towhee|junco|cardinal|grosbeak|crossbill|siskin|redpoll)/
    }
  ];

  for (const group of groupTests) {
    if (group.test.test(name)) {
      return group.label;
    }
  }

  return 'Other Birds';
}

function decodeEntities(text) {
  return text
    .replaceAll('&#x1f600;', '')
    .replaceAll('&#x1fab4;', '')
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function extractCollaboratorNames(comment) {
  if (!comment) {
    return [];
  }

  const text = decodeEntities(comment);
  const names = new Set();
  const stopFragments = new Set([
    'full group',
    'checklist',
    'christmas bird count',
    'birding day',
    'possible',
    'trail',
    'ranch',
    'park',
    'run',
    'count'
  ]);

  const groupCapture = text.match(/group\s+(.+?)\s+checklist/i);
  if (groupCapture && groupCapture[1]) {
    groupCapture[1]
      .split(',')
      .map((value) => value.trim())
      .forEach((candidate) => {
        if (/^[A-Z][a-z]+\s+[A-Z][a-z]+$/.test(candidate)) {
          names.add(candidate);
        }
      });
  }

  const withCapture = text.match(/\bwith\b(.+)/i);
  const scopedText = withCapture ? withCapture[1] : '';
  const generalMatches = scopedText.matchAll(
    /\b([A-Z][a-z]{1,24}\s+[A-Z][a-z]{1,24})\b/g
  );
  for (const match of generalMatches) {
    const candidate = match[1].trim();
    const lower = candidate.toLowerCase();
    if ([...stopFragments].some((frag) => lower.includes(frag))) {
      continue;
    }
    if (candidate.split(' ').length === 2) {
      names.add(candidate);
    }
  }

  return Array.from(names);
}

function getChecklistStats(observations) {
  const checklistMap = new Map();

  observations.forEach((obs) => {
    if (!obs.submissionId) {
      return;
    }

    if (!checklistMap.has(obs.submissionId)) {
      checklistMap.set(obs.submissionId, {
        submissionId: obs.submissionId,
        date: obs.date,
        year: obs.year,
        location: obs.location,
        locationId: obs.locationId,
        stateProvince: obs.stateProvince,
        countryCode: obs.countryCode,
        observerCount: obs.observerCount || 1,
        durationMin: obs.durationMin || 0,
        distanceKm: obs.distanceKm || 0,
        checklistComments: obs.checklistComments || '',
        species: new Set(),
        individuals: 0,
        hasAnyCountX: false
      });
    }

    const checklist = checklistMap.get(obs.submissionId);
    if (!checklist.checklistComments && obs.checklistComments) {
      checklist.checklistComments = obs.checklistComments;
    }
    checklist.species.add(obs.commonName);
    if (typeof obs.countNumber === 'number') {
      checklist.individuals += obs.countNumber;
    } else {
      checklist.hasAnyCountX = true;
      checklist.individuals += 1;
    }
  });

  return checklistMap;
}

function getTopN(mapLike, count = 5, valueGetter = (value) => value) {
  return Array.from(mapLike.entries())
    .sort((a, b) => valueGetter(b[1]) - valueGetter(a[1]))
    .slice(0, count)
    .map(([label, value]) => ({ label, value: valueGetter(value), raw: value }));
}

function getLongestStreak(dateSet) {
  const sortedDates = Array.from(dateSet).sort();
  if (!sortedDates.length) {
    return { length: 0, startDate: null, endDate: null };
  }

  let best = { length: 1, startDate: sortedDates[0], endDate: sortedDates[0] };
  let current = { length: 1, startDate: sortedDates[0], endDate: sortedDates[0] };

  for (let i = 1; i < sortedDates.length; i += 1) {
    const prev = new Date(`${sortedDates[i - 1]}T12:00:00`);
    const curr = new Date(`${sortedDates[i]}T12:00:00`);
    const diffDays = Math.round((curr - prev) / 86400000);

    if (diffDays === 1) {
      current.length += 1;
      current.endDate = sortedDates[i];
    } else {
      if (current.length > best.length) {
        best = { ...current };
      }
      current = { length: 1, startDate: sortedDates[i], endDate: sortedDates[i] };
    }
  }

  if (current.length > best.length) {
    best = { ...current };
  }

  return best;
}

function toCountryName(code) {
  if (!code) {
    return 'Unknown';
  }
  return COUNTRY_NAMES[code] || code;
}

function aggregateYear(checklists, year) {
  const selected = year
    ? checklists.filter((item) => item.year === year)
    : checklists;

  const speciesSet = new Set();
  let totalIndividuals = 0;
  let totalDistance = 0;
  let sharedChecklists = 0;

  selected.forEach((list) => {
    totalIndividuals += list.individuals;
    totalDistance += list.distanceKm || 0;
    if (list.observerCount > 1) {
      sharedChecklists += 1;
    }
    list.species.forEach((species) => speciesSet.add(species));
  });

  return {
    checklistCount: selected.length,
    speciesCount: speciesSet.size,
    totalIndividuals,
    totalDistance,
    sharedChecklists
  };
}

function percentileRank(items, selectedLabel) {
  if (!items.length) {
    return null;
  }

  const sorted = [...items].sort((a, b) => b.value - a.value);
  const index = sorted.findIndex((item) => item.label === selectedLabel);
  if (index < 0) {
    return null;
  }

  return ((sorted.length - index) / sorted.length) * 100;
}

export function computeWrapped(rawRows, options = {}) {
  const observations = rawRows
    .map(toObservation)
    .filter((obs) => obs.date && obs.submissionId);

  const allYears = Array.from(
    new Set(observations.map((obs) => obs.year).filter(Boolean))
  ).sort((a, b) => a - b);
  const yearlyChecklistCounts = new Map();
  observations.forEach((obs) => {
    if (!yearlyChecklistCounts.has(obs.year)) {
      yearlyChecklistCounts.set(obs.year, new Set());
    }
    yearlyChecklistCounts.get(obs.year).add(obs.submissionId);
  });

  const defaultYear = (() => {
    if (!allYears.length) {
      return null;
    }
    const latestYear = allYears[allYears.length - 1];
    if (allYears.length < 2) {
      return latestYear;
    }

    const previousYear = allYears[allYears.length - 2];
    const latestCount = yearlyChecklistCounts.get(latestYear)?.size || 0;
    const previousCount = yearlyChecklistCounts.get(previousYear)?.size || 0;
    const currentCalendarYear = new Date().getFullYear();

    const isPartialCurrentYear =
      latestYear === currentCalendarYear &&
      latestCount < Math.max(10, Math.floor(previousCount * 0.25));

    return isPartialCurrentYear ? previousYear : latestYear;
  })();

  const selectedYear =
    options.selectedYear && allYears.includes(options.selectedYear)
      ? options.selectedYear
      : defaultYear;

  const checklistMap = getChecklistStats(observations);
  const allChecklists = Array.from(checklistMap.values());
  const yearChecklists = allChecklists.filter(
    (list) => list.year === selectedYear
  );

  const dateSet = new Set(yearChecklists.map((list) => list.date));
  const streak = getLongestStreak(dateSet);

  const monthly = Array.from({ length: 12 }, (_, monthIndex) => {
    const monthChecklists = yearChecklists.filter(
      (list) => new Date(`${list.date}T12:00:00`).getMonth() === monthIndex
    );
    const monthSpecies = new Set();
    let individuals = 0;
    monthChecklists.forEach((list) => {
      individuals += list.individuals;
      list.species.forEach((species) => monthSpecies.add(species));
    });
    return {
      month: MONTH_NAMES[monthIndex],
      monthIndex,
      checklists: monthChecklists.length,
      species: monthSpecies.size,
      individuals
    };
  });

  const dailyStats = new Map();
  yearChecklists.forEach((list) => {
    if (!dailyStats.has(list.date)) {
      dailyStats.set(list.date, {
        date: list.date,
        checklists: 0,
        individuals: 0,
        species: new Set()
      });
    }
    const day = dailyStats.get(list.date);
    day.checklists += 1;
    day.individuals += list.individuals;
    list.species.forEach((species) => day.species.add(species));
  });

  const bestBirdDay = Array.from(dailyStats.values()).sort((a, b) => {
    if (b.species.size !== a.species.size) {
      return b.species.size - a.species.size;
    }
    return b.individuals - a.individuals;
  })[0] || { date: null, species: new Set(), individuals: 0, checklists: 0 };

  const mostChecklistsDay = Array.from(dailyStats.values()).sort(
    (a, b) => b.checklists - a.checklists
  )[0] || { date: null, checklists: 0 };

  const locationCounts = new Map();
  yearChecklists.forEach((list) => {
    const key = list.location || 'Unknown location';
    if (!locationCounts.has(key)) {
      locationCounts.set(key, {
        checklists: 0,
        species: new Set(),
        individuals: 0
      });
    }
    const loc = locationCounts.get(key);
    loc.checklists += 1;
    loc.individuals += list.individuals;
    list.species.forEach((species) => loc.species.add(species));
  });

  const mostFrequentLocation = Array.from(locationCounts.entries())
    .map(([location, data]) => ({
      location,
      checklists: data.checklists,
      species: data.species.size,
      individuals: data.individuals
    }))
    .sort((a, b) => b.checklists - a.checklists)[0] || null;

  const stateStats = new Map();
  yearChecklists.forEach((list) => {
    const key = list.stateProvince || 'Unknown';
    if (!stateStats.has(key)) {
      stateStats.set(key, {
        checklists: 0,
        species: new Set(),
        individuals: 0,
        distanceKm: 0
      });
    }
    const item = stateStats.get(key);
    item.checklists += 1;
    item.individuals += list.individuals;
    item.distanceKm += list.distanceKm || 0;
    list.species.forEach((species) => item.species.add(species));
  });

  const countryStats = new Map();
  yearChecklists.forEach((list) => {
    const key = list.countryCode || '??';
    if (!countryStats.has(key)) {
      countryStats.set(key, {
        checklists: 0,
        species: new Set(),
        individuals: 0
      });
    }
    const country = countryStats.get(key);
    country.checklists += 1;
    country.individuals += list.individuals;
    list.species.forEach((species) => country.species.add(species));
  });

  const weekDayMap = new Map();
  yearChecklists.forEach((list) => {
    const weekday = new Date(`${list.date}T12:00:00`).getDay();
    if (!weekDayMap.has(weekday)) {
      weekDayMap.set(weekday, { checklists: 0, species: new Set() });
    }
    const day = weekDayMap.get(weekday);
    day.checklists += 1;
    list.species.forEach((species) => day.species.add(species));
  });

  const topWeekDayEntry = Array.from(weekDayMap.entries()).sort(
    (a, b) => b[1].checklists - a[1].checklists
  )[0];

  const speciesStats = new Map();
  observations.forEach((obs) => {
    if (!speciesStats.has(obs.commonName)) {
      speciesStats.set(obs.commonName, {
        commonName: obs.commonName,
        scientificName: obs.scientificName,
        firstYear: obs.year,
        lifetimeChecklists: new Set(),
        yearlyChecklists: new Set(),
        lifetimeIndividuals: 0,
        yearIndividuals: 0
      });
    }
    const species = speciesStats.get(obs.commonName);
    species.lifetimeChecklists.add(obs.submissionId);
    species.lifetimeIndividuals += typeof obs.countNumber === 'number' ? obs.countNumber : 1;
    if (obs.year === selectedYear) {
      species.yearlyChecklists.add(obs.submissionId);
      species.yearIndividuals += typeof obs.countNumber === 'number' ? obs.countNumber : 1;
    }
    if (obs.year && species.firstYear && obs.year < species.firstYear) {
      species.firstYear = obs.year;
    }
  });

  const speciesSeenThisYear = Array.from(speciesStats.values()).filter(
    (item) => item.yearlyChecklists.size > 0
  );

  const rarestSpecies = speciesSeenThisYear
    .sort((a, b) => {
      if (a.lifetimeChecklists.size !== b.lifetimeChecklists.size) {
        return a.lifetimeChecklists.size - b.lifetimeChecklists.size;
      }
      if (a.yearlyChecklists.size !== b.yearlyChecklists.size) {
        return a.yearlyChecklists.size - b.yearlyChecklists.size;
      }
      return a.lifetimeIndividuals - b.lifetimeIndividuals;
    })[0] || null;

  const groupStats = new Map();
  yearChecklists.forEach((list) => {
    list.species.forEach((speciesName) => {
      const group = classifyBirdGroup(speciesName);
      if (!groupStats.has(group)) {
        groupStats.set(group, { species: new Set(), sightings: 0 });
      }
      const item = groupStats.get(group);
      item.species.add(speciesName);
      item.sightings += 1;
    });
  });

  const familyBuckets = Array.from(groupStats.entries())
    .map(([group, stats]) => ({
      group,
      species: stats.species.size,
      sightings: stats.sightings
    }))
    .sort((a, b) => b.sightings - a.sightings);

  const yearAggregate = aggregateYear(allChecklists, selectedYear);
  const lifetimeAggregate = aggregateYear(allChecklists, null);

  const byYear = new Map();
  allChecklists.forEach((list) => {
    if (!byYear.has(list.year)) {
      byYear.set(list.year, {
        checklists: 0,
        individuals: 0,
        distanceKm: 0,
        species: new Set()
      });
    }
    const item = byYear.get(list.year);
    item.checklists += 1;
    item.individuals += list.individuals;
    item.distanceKm += list.distanceKm || 0;
    list.species.forEach((species) => item.species.add(species));
  });

  const yearlyComparison = Array.from(byYear.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([year, data]) => ({
      year,
      checklists: data.checklists,
      individuals: data.individuals,
      distanceKm: data.distanceKm,
      species: data.species.size
    }));

  const selectedYearLabel = String(selectedYear);
  const checklistPercentile = percentileRank(
    yearlyComparison.map((item) => ({ label: String(item.year), value: item.checklists })),
    selectedYearLabel
  );
  const observationPercentile = percentileRank(
    yearlyComparison.map((item) => ({ label: String(item.year), value: item.individuals })),
    selectedYearLabel
  );

  const totalBirdDays = dateSet.size;
  const avgBirdsPerDay = totalBirdDays
    ? yearAggregate.totalIndividuals / totalBirdDays
    : 0;

  const topStates = getTopN(stateStats, 8, (value) => value.checklists).map((entry) => ({
    stateProvince: entry.label,
    checklists: entry.raw.checklists,
    species: entry.raw.species.size,
    individuals: entry.raw.individuals,
    distanceKm: entry.raw.distanceKm
  }));

  const topCountries = getTopN(countryStats, 6, (value) => value.checklists).map((entry) => ({
    countryCode: entry.label,
    countryName: toCountryName(entry.label),
    checklists: entry.raw.checklists,
    species: entry.raw.species.size,
    individuals: entry.raw.individuals
  }));

  const sharedChecklists = yearChecklists.filter((list) => list.observerCount > 1);
  const averageGroupSize = sharedChecklists.length
    ? sharedChecklists.reduce((sum, item) => sum + item.observerCount, 0) / sharedChecklists.length
    : 0;
  const collaboratorCounts = new Map();
  sharedChecklists.forEach((list) => {
    const names = extractCollaboratorNames(list.checklistComments);
    names.forEach((name) => {
      collaboratorCounts.set(name, (collaboratorCounts.get(name) || 0) + 1);
    });
  });
  const topCollaborator = Array.from(collaboratorCounts.entries())
    .sort((a, b) => b[1] - a[1])[0];

  return {
    selectedYear,
    allYears,
    observations,
    allChecklists,
    yearChecklists,
    monthly,
    streak: {
      ...streak,
      startDateLabel: streak.startDate ? formatDate(streak.startDate) : null,
      endDateLabel: streak.endDate ? formatDate(streak.endDate) : null
    },
    totals: {
      checklists: yearAggregate.checklistCount,
      species: yearAggregate.speciesCount,
      individuals: yearAggregate.totalIndividuals,
      distanceKm: yearAggregate.totalDistance,
      birdDays: totalBirdDays,
      avgBirdsPerDay
    },
    lifetimeTotals: {
      checklists: lifetimeAggregate.checklistCount,
      species: lifetimeAggregate.speciesCount,
      individuals: lifetimeAggregate.totalIndividuals,
      distanceKm: lifetimeAggregate.totalDistance
    },
    comparisons: {
      checklistShare: lifetimeAggregate.checklistCount
        ? (yearAggregate.checklistCount / lifetimeAggregate.checklistCount) * 100
        : 0,
      individualShare: lifetimeAggregate.totalIndividuals
        ? (yearAggregate.totalIndividuals / lifetimeAggregate.totalIndividuals) * 100
        : 0,
      distanceShare: lifetimeAggregate.totalDistance
        ? (yearAggregate.totalDistance / lifetimeAggregate.totalDistance) * 100
        : 0,
      checklistPercentile,
      observationPercentile
    },
    yearlyComparison,
    mostFrequentLocation,
    topStates,
    topCountries,
    topWeekDay: topWeekDayEntry
      ? {
          dayIndex: topWeekDayEntry[0],
          dayName: DAY_NAMES[topWeekDayEntry[0]],
          checklists: topWeekDayEntry[1].checklists,
          species: topWeekDayEntry[1].species.size
        }
      : null,
    bestBirdDay: {
      date: bestBirdDay.date,
      dateLabel: bestBirdDay.date ? formatDate(bestBirdDay.date) : null,
      checklists: bestBirdDay.checklists,
      individuals: bestBirdDay.individuals,
      species: bestBirdDay.species.size
    },
    mostChecklistsDay: {
      date: mostChecklistsDay.date,
      dateLabel: mostChecklistsDay.date ? formatDate(mostChecklistsDay.date) : null,
      checklists: mostChecklistsDay.checklists
    },
    familyBuckets,
    rarestSpecies: rarestSpecies
      ? {
          commonName: rarestSpecies.commonName,
          scientificName: rarestSpecies.scientificName,
          lifetimeChecklists: rarestSpecies.lifetimeChecklists.size,
          yearlyChecklists: rarestSpecies.yearlyChecklists.size,
          lifetimeIndividuals: rarestSpecies.lifetimeIndividuals,
          rarityScore: rarestSpecies.lifetimeChecklists.size
            ? 1 / rarestSpecies.lifetimeChecklists.size
            : 1,
          interpretation:
            rarestSpecies.lifetimeChecklists.size === 1
              ? 'Lifetime one-off sighting in your data. Flag this for a story slide.'
              : `Seen on only ${rarestSpecies.lifetimeChecklists.size} lifetime checklists, making it one of your personal rarities.`
        }
      : null,
    sharedBirding: {
      sharedChecklistCount: sharedChecklists.length,
      averageGroupSize,
      topCollaborator: topCollaborator
        ? { name: topCollaborator[0], sharedLists: topCollaborator[1] }
        : null,
      note: topCollaborator
        ? 'Top collaborator inferred from checklist comments and group metadata in your CSV.'
        : 'CSV export does not consistently include collaborator names; using Number of Observers fallback.'
    }
  };
}

export function formatNumber(value, digits = 0) {
  return Number(value || 0).toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits
  });
}

export function formatDistanceKm(value) {
  return `${formatNumber(value, 1)} km`;
}

export function formatPercent(value) {
  return `${formatNumber(value, 1)}%`;
}
