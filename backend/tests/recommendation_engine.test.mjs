import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreAndFilterDestinations } from '../src/services/recommendation.service.mjs';

function makeCatalog() {
  const lguByCode = new Map([
    ['laoag-city', { lgu_code: 'laoag-city', name: 'Laoag City', center_latitude: 18.1978, center_longitude: 120.5936 }],
    ['batac-city', { lgu_code: 'batac-city', name: 'Batac City', center_latitude: 18.0554, center_longitude: 120.5649 }],
    ['pagudpud', { lgu_code: 'pagudpud', name: 'Pagudpud', center_latitude: 18.5612, center_longitude: 120.7868 }],
  ]);

  const destinations = [
    {
      id: 1,
      slug: 'batac-empanada',
      name: 'Batac Riverside Empanadaan',
      lguCode: 'batac-city',
      lguName: 'Batac City',
      tourismCluster: 'central_heritage',
      terrainType: 'rolling_inland',
      tortuosityMultiplier: 1.2,
      baselineDispersalBonus: 0.4,
      categoryCode: 'food_culinary',
      categoryName: 'Food & Culinary',
      description: 'Famous Ilocos empanada plaza',
      coordinates: { latitude: 18.056, longitude: 120.565 },
      popularityTier: 'iconic_hub',
      highwayAccessible: true,
      roadCondition: 'paved_all_weather',
      recommendedDurationMinutes: 45,
      bestTimeOfDay: 'afternoon,evening',
      isCommunityBased: true,
      isLesserKnown: true,
      verificationStatus: 'verified',
      pricing: { singleVisitPerPersonCost: 0, estimatedMealMin: 180, isFree: true },
      todaySchedule: { is24Hours: false, openingTime: '08:00', closingTime: '21:00', temporarilyClosed: false },
      tags: [{ slug: 'local-food', name: 'Local Food', categoryCode: 'food_culinary' }],
    },
    {
      id: 2,
      slug: 'batac-shrine',
      name: 'Gregorio Aglipay National Shrine',
      lguCode: 'batac-city',
      lguName: 'Batac City',
      tourismCluster: 'central_heritage',
      terrainType: 'rolling_inland',
      tortuosityMultiplier: 1.2,
      baselineDispersalBonus: 0.6,
      categoryCode: 'heritage_cultural',
      categoryName: 'Heritage & Cultural',
      description: 'Historic shrine in Batac',
      coordinates: { latitude: 18.059, longitude: 120.569 },
      popularityTier: 'hidden_gem',
      highwayAccessible: true,
      roadCondition: 'paved_all_weather',
      recommendedDurationMinutes: 45,
      bestTimeOfDay: 'morning',
      isCommunityBased: false,
      isLesserKnown: true,
      verificationStatus: 'verified',
      pricing: { singleVisitPerPersonCost: 0, estimatedMealMin: 0, isFree: true },
      todaySchedule: { is24Hours: false, openingTime: '08:00', closingTime: '17:00', temporarilyClosed: false },
      tags: [{ slug: 'historical', name: 'Historical', categoryCode: 'heritage_cultural' }],
    },
    {
      id: 3,
      slug: 'remote-4x4-peak',
      name: 'Remote 4x4 Highland Peak',
      lguCode: 'batac-city',
      lguName: 'Batac City',
      tourismCluster: 'central_heritage',
      terrainType: 'mountainous_winding',
      tortuosityMultiplier: 1.6,
      baselineDispersalBonus: 0.8,
      categoryCode: 'heritage_cultural',
      categoryName: 'Heritage & Cultural',
      description: 'Remote ridge monument requiring 4x4',
      coordinates: { latitude: 18.07, longitude: 120.58 },
      popularityTier: 'hidden_gem',
      highwayAccessible: false,
      roadCondition: '4x4_or_trek_required',
      recommendedDurationMinutes: 90,
      bestTimeOfDay: 'morning',
      isCommunityBased: true,
      isLesserKnown: true,
      verificationStatus: 'verified',
      pricing: { singleVisitPerPersonCost: 0, estimatedMealMin: 0, isFree: true },
      todaySchedule: { is24Hours: true, temporarilyClosed: false },
      tags: [{ slug: 'historical', name: 'Historical', categoryCode: 'heritage_cultural' }],
    },
    {
      id: 4,
      slug: 'pagudpud-far-beach',
      name: 'Saud Beach Pagudpud',
      lguCode: 'pagudpud',
      lguName: 'Pagudpud',
      tourismCluster: 'northern_coastal',
      terrainType: 'flat_coastal',
      tortuosityMultiplier: 1.35,
      baselineDispersalBonus: 0.3,
      categoryCode: 'natural_attraction',
      categoryName: 'Nature & Scenic',
      description: 'White sand beach in Pagudpud',
      coordinates: { latitude: 18.579, longitude: 120.785 },
      popularityTier: 'iconic_hub',
      highwayAccessible: true,
      roadCondition: 'paved_all_weather',
      recommendedDurationMinutes: 120,
      bestTimeOfDay: 'sunset',
      isCommunityBased: false,
      isLesserKnown: false,
      verificationStatus: 'verified',
      pricing: { singleVisitPerPersonCost: 50, estimatedMealMin: 0, isFree: false },
      todaySchedule: { is24Hours: true, temporarilyClosed: false },
      tags: [{ slug: 'beach', name: 'Beach', categoryCode: 'natural_attraction' }],
    },
  ];

  return { destinations, lguByCode, targetDay: 1 };
}

test('locked/pinned destinations are never dropped and rank at top', () => {
  const res = scoreAndFilterDestinations(makeCatalog(), {
    originLguCode: 'laoag-city',
    categories: ['heritage_cultural'],
    preferredLgus: ['batac-city'],
    lockedDestinationIds: [1],
    transportMode: 'privateCar',
    availableDays: 1,
    availableHoursPerDay: 6,
  });
  assert.equal(res.viable[0].id, 1);
  assert.ok(res.viable[0].explanationReasons.includes('Pinned by you'));
});

test('publicCommute ranks highway-accessible paved spots above 4x4/trek spots', () => {
  const res = scoreAndFilterDestinations(makeCatalog(), {
    originLguCode: 'batac-city',
    categories: ['heritage_cultural'],
    preferredLgus: ['batac-city'],
    transportMode: 'publicCommute',
    availableDays: 1,
    availableHoursPerDay: 6,
  });
  const pavedIdx = res.viable.findIndex((i) => i.id === 2);
  const trekIdx = res.viable.findIndex((i) => i.id === 3);
  assert.ok(pavedIdx >= 0 && trekIdx >= 0);
  assert.ok(pavedIdx < trekIdx);
});

test('profile baseline interestTags do not zero out a different category/LGU prompt', () => {
  const res = scoreAndFilterDestinations(makeCatalog(), {
    originLguCode: 'batac-city',
    categories: ['heritage_cultural'],
    preferredLgus: ['batac-city'],
    interestTags: ['surfing'],
    transportMode: 'privateCar',
    availableDays: 1,
    availableHoursPerDay: 6,
  });
  assert.ok(res.viable.length >= 1);
  assert.ok(res.viable.some((i) => i.id === 2));
});

test('short 1-hour trip filters out far 70km+ Pagudpud stops from Laoag', () => {
  const res = scoreAndFilterDestinations(makeCatalog(), {
    originLguCode: 'laoag-city',
    transportMode: 'privateCar',
    availableDays: 1,
    availableHoursPerDay: 1,
  });
  assert.ok(!res.viable.some((i) => i.id === 4));
});

test('food_culinary venues respect estimatedMealMin against tight budgets', () => {
  const res = scoreAndFilterDestinations(makeCatalog(), {
    originLguCode: 'batac-city',
    categories: ['food_culinary'],
    budgetAmount: 100,
    budgetScope: 'perPerson',
    transportMode: 'privateCar',
    availableDays: 1,
    availableHoursPerDay: 6,
  });
  assert.equal(res.viable.length, 0);
});


test('negative constraints exclude churches and easyAccessOnly excludes 4x4/trek spots', () => {
  const res = scoreAndFilterDestinations(makeCatalog(), {
    originLguCode: 'batac-city',
    excludedCategories: ['heritage_cultural'],
    easyAccessOnly: true,
    transportMode: 'privateCar',
    availableDays: 1,
    availableHoursPerDay: 8,
  });
  assert.ok(res.viable.every((d) => d.categoryCode !== 'heritage_cultural'));
  assert.ok(res.viable.every((d) => d.roadCondition !== '4x4_or_trek_required'));
});
