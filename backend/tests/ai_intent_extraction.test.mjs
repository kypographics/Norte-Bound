import test from 'node:test';
import assert from 'node:assert/strict';

import { deterministicExtract, matchNamedDestinations } from '../src/services/ai.intent.service.mjs';

const SAMPLE_LGUS = [
  { lgu_code: 'pagudpud', name: 'Pagudpud', tourism_cluster: 'northern_coast' },
  { lgu_code: 'burgos', name: 'Burgos', tourism_cluster: 'northern_coast' },
  { lgu_code: 'bangui', name: 'Bangui', tourism_cluster: 'northern_coast' },
  { lgu_code: 'paoay', name: 'Paoay', tourism_cluster: 'southern_heritage_coast' },
  { lgu_code: 'batac-city', name: 'Batac City', tourism_cluster: 'southern_heritage_coast' },
  { lgu_code: 'laoag-city', name: 'Laoag City', tourism_cluster: 'central_urban_heritage' },
  { lgu_code: 'adams', name: 'Adams', tourism_cluster: 'eastern_agri_highland' },
];

test('deterministicExtract understands Taglish, 2D1N, shorthand budgets, landmarks, and overnight stay', () => {
  const result = deterministicExtract(
    '2D1N barkada roadtrip sa Saud Beach at Kapurpurawan, overnight in Pagudpud, 12k buong grupo by van, chill lang with Batac empanada foodtrip',
    SAMPLE_LGUS,
    [],
  );

  assert.equal(result.extracted.availableDays, 2);
  assert.equal(result.extracted.groupSize, 4);
  assert.equal(result.extracted.budgetAmount, 12000);
  assert.equal(result.extracted.budgetScope, 'totalGroup');
  assert.equal(result.extracted.transportMode, 'privateCar');
  assert.equal(result.extracted.pacing, 'relaxed');
  assert.equal(result.extracted.overnightLguCode, 'pagudpud');
  assert.ok(result.extracted.preferredLgus.includes('pagudpud'));
  assert.ok(result.extracted.preferredLgus.includes('burgos'));
  assert.ok(result.extracted.preferredLgus.includes('batac-city'));
  assert.ok(result.extracted.categories.includes('food_culinary'));
  assert.ok(result.guideNote.includes('2-day'));
  assert.ok(result.confidenceHighlights.length >= 3);
});

test('deterministicExtract handles tipid solo motor rides with decimal k budget', () => {
  const result = deterministicExtract(
    'Tipid 1-day solo magmomotor to Anuplig falls, under 1.5k kanya-kanya, maaga start',
    SAMPLE_LGUS,
    [],
  );

  assert.equal(result.extracted.availableDays, 1);
  assert.equal(result.extracted.groupSize, 1);
  assert.equal(result.extracted.budgetAmount, 1500);
  assert.equal(result.extracted.budgetLevel, 'budget');
  assert.equal(result.extracted.budgetScope, 'perPerson');
  assert.equal(result.extracted.transportMode, 'motorcycle');
  assert.equal(result.extracted.startTime, '06:30');
  assert.ok(result.extracted.preferredLgus.includes('adams'));
  assert.ok(result.extracted.preferredScenery.includes('highland'));
  assert.ok(result.explicitFields.includes('travelers'));
  assert.ok(result.explicitFields.includes('budget'));
  assert.ok(result.explicitFields.includes('transport'));
});

test('deterministicExtract never assumes solo when companions are not mentioned', () => {
  const result = deterministicExtract(
    'i want a 2 day trip in pagudpud beaches and heritage sites',
    SAMPLE_LGUS,
    [],
  );

  assert.equal(result.extracted.availableDays, 2);
  assert.ok(result.extracted.preferredLgus.includes('pagudpud'));
  assert.ok(result.explicitFields.includes('days'));
  assert.ok(result.explicitFields.includes('vibe'));
  assert.equal(result.explicitFields.includes('travelers'), false);
  assert.equal(result.explicitFields.includes('budget'), false);
  assert.equal(result.explicitFields.includes('transport'), false);
  assert.equal(/\bsolo\b/i.test(result.guideNote), false);
});

test('deterministicExtract recognizes singular "2 person" and marks travelers explicit', () => {
  const result = deterministicExtract(
    'i want a 2 person with a 1 day trip pagudpud beach',
    SAMPLE_LGUS,
    [],
  );

  assert.equal(result.extracted.groupSize, 2);
  assert.equal(result.extracted.availableDays, 1);
  assert.ok(result.explicitFields.includes('travelers'));
  assert.ok(result.explicitFields.includes('days'));
  assert.ok(result.explicitFields.includes('vibe'));
});

test('deterministicExtract recognizes minute/hour durations like "30 minute" and skips Trip Length', () => {
  const result = deterministicExtract(
    'im looking for a 30 minute look in batac, expereinced the batac empanada and cultural site',
    SAMPLE_LGUS,
    [],
  );

  assert.equal(result.extracted.availableDays, 1);
  assert.equal(result.extracted.availableHoursPerDay, 0.5);
  assert.ok(result.explicitFields.includes('days'));
  assert.ok(result.explicitFields.includes('vibe'));
  assert.ok(result.extracted.preferredLgus.includes('batac-city'));
  assert.ok(result.confidenceHighlights.includes('30 mins'));
});

test('matchNamedDestinations pins explicitly named verified landmarks and Batac empanada', () => {
  const catalog = [
    { id: 10, name: 'Kapurpurawan Rock Formation', slug: 'kapurpurawan-rock-formation' },
    { id: 11, name: 'Bangui Windmills', slug: 'bangui-windmills' },
    { id: 12, name: 'Batac Riverside Empanadaan', slug: 'batac-riverside-empanadaan' },
  ];
  const matched = matchNamedDestinations(
    'I want to visit Kapurpurawan and try Batac empanada',
    catalog,
  );
  assert.deepEqual(
    matched.map((d) => d.id),
    [10, 12],
  );
});

test('deterministicExtract understands basic Ilocano food, church, budget, and solo terms', () => {
  const result = deterministicExtract(
    'Maymaysa nak nga agpasyar, mangan ken simbaan diay Batac, nalaka laeng, 1 aldaw',
    SAMPLE_LGUS,
    [],
  );

  assert.equal(result.extracted.groupSize, 1);
  assert.equal(result.extracted.availableDays, 1);
  assert.equal(result.extracted.budgetLevel, 'budget');
  assert.ok(result.extracted.categories.includes('food_culinary'));
  assert.ok(result.extracted.categories.includes('heritage_cultural'));
  assert.ok(result.extracted.preferredLgus.includes('batac-city'));
  assert.ok(result.explicitFields.includes('travelers'));
  assert.ok(result.explicitFields.includes('budget'));
  assert.ok(result.explicitFields.includes('days'));
});

test('deterministicExtract understands basic Ilocano nature, group, and commute terms', () => {
  const result = deterministicExtract(
    '2 aldaw nga pasyar kadagiti gagayyem, baybay ken dissuor, awan lugan mi',
    SAMPLE_LGUS,
    [],
  );

  assert.equal(result.extracted.availableDays, 2);
  assert.equal(result.extracted.groupSize, 4);
  assert.equal(result.extracted.transportMode, 'publicCommute');
  assert.ok(result.extracted.categories.includes('natural_attraction'));
  assert.ok(result.extracted.preferredScenery.includes('coastal'));
  assert.ok(result.extracted.preferredScenery.includes('highland'));
});
