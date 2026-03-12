import fs from 'node:fs/promises';
import { computeWrapped, parseCsv } from './analytics.mjs';

const csv = await fs.readFile('./MyEBirdData.csv', 'utf8');
const rows = parseCsv(csv);
const wrapped = computeWrapped(rows, {});

console.log('Selected year:', wrapped.selectedYear);
console.log('Rows:', wrapped.observations.length);
console.log('Checklists:', wrapped.totals.checklists);
console.log('Species:', wrapped.totals.species);
console.log('Individuals:', wrapped.totals.individuals);
console.log('Distance km:', wrapped.totals.distanceKm.toFixed(1));
console.log('Longest streak:', wrapped.streak.length, wrapped.streak.startDate, wrapped.streak.endDate);
console.log('Most frequented location:', wrapped.mostFrequentLocation?.location);
console.log('Top weekday:', wrapped.topWeekDay?.dayName, wrapped.topWeekDay?.checklists);
console.log('Best bird day:', wrapped.bestBirdDay.date, wrapped.bestBirdDay.species);
console.log('Rarest species:', wrapped.rarestSpecies?.commonName, wrapped.rarestSpecies?.lifetimeChecklists);
console.log('Top collaborator:', wrapped.sharedBirding?.topCollaborator);
console.log('Top states:', wrapped.topStates.slice(0, 3));
console.log('Countries:', wrapped.topCountries);
console.log('Family buckets:', wrapped.familyBuckets.slice(0, 5));
