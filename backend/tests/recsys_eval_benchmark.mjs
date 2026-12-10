import { closePool, query } from '../src/config/db.mjs';
import { deterministicExtract } from '../src/services/ai.intent.service.mjs';
import { getRecommendations } from '../src/services/recommendation.service.mjs';
import { generateFeasibleItinerary } from '../src/services/itinerary.service.mjs';

const GOLDEN_PROMPTS = [
  { id: 1, prompt: '30 minute quick stop in Batac for empanada and cultural site', origin: 'batac-city', expectNonEmpty: true },
  { id: 2, prompt: '2D1N Pagudpud beach and windmills barkada road trip 5k total group', expectNonEmpty: true },
  { id: 3, prompt: 'solo tipid motor ride 1.5k budget Laoag and Paoay food trip', expectNonEmpty: true },
  { id: 4, prompt: 'senior-friendly relaxed heritage tour in Laoag and Sarrat, no hiking', expectNonEmpty: true },
  { id: 5, prompt: 'hidden gems and waterfalls in Adams, avoid crowds', expectNonEmpty: true },
  { id: 6, prompt: 'food trip in Burgos and Bangui', expectNonEmpty: true },
  { id: 7, prompt: 'adventure trip in Pagudpud with surfing and falls', expectNonEmpty: true },
  { id: 8, prompt: 'no churches, just beaches and local food in Ilocos Norte', expectNonEmpty: true },
  { id: 9, prompt: '3-day explorer loop across Ilocos Norte for a couple by private car', expectNonEmpty: true },
  { id: 10, prompt: 'commute-friendly day trip from Laoag City under 1500 per person', expectNonEmpty: true },
  { id: 11, prompt: 'weaving and pottery craft experience in Paoay, Pinili, and San Nicolas', expectNonEmpty: true },
  { id: 12, prompt: 'sunset spots in Currimao and Badoc', expectNonEmpty: true },
  { id: 13, prompt: '2-hour coffee and heritage walk in Laoag City', expectNonEmpty: true },
  { id: 14, prompt: 'family weekend with kids in Paoay Sand Dunes and Batac', expectNonEmpty: true },
  { id: 15, prompt: 'budgetarian solo commute 1k in Batac and Paoay', expectNonEmpty: true },
];

async function runBenchmark() {
  const lgus = await query('SELECT lgu_code, name FROM lgus');
  const tags = await query('SELECT tag_slug, display_name, category_code FROM interest_tags');

  let passed = 0;
  let zeroResultCount = 0;
  let feasibleCount = 0;
  let dispersalMet = 0;

  for (const tc of GOLDEN_PROMPTS) {
    const ext = deterministicExtract(tc.prompt, lgus, tags);
    const prefs = {
      ...ext.extracted,
      originLguCode: tc.origin ?? 'laoag-city',
      limit: 12,
    };
    const rec = await getRecommendations(prefs);
    const itin = await generateFeasibleItinerary(prefs);

    const hasMatches = rec.items.length > 0 && itin.totalStops > 0;
    if (!hasMatches) zeroResultCount += 1;
    if (itin.feasibilityReport.isFeasible) feasibleCount += 1;
    if (rec.dispersalSummary.meetsThirtyPercentTarget) dispersalMet += 1;
    if (hasMatches) passed += 1;

    const topCats = [...new Set(rec.items.slice(0, 5).map((i) => i.categoryCode))];
    const scoreRange =
      rec.items.length >= 2
        ? `${rec.items[0].matchPercentage}%–${rec.items[rec.items.length - 1].matchPercentage}%`
        : rec.items.length === 1
          ? `${rec.items[0].matchPercentage}%`
          : 'none';

    console.log(
      `[#${String(tc.id).padStart(2, '0')}] ${hasMatches ? 'PASS' : 'FAIL'} | recs=${rec.items.length} (${scoreRange}) | stops=${itin.totalStops} | feasible=${itin.feasibilityReport.isFeasible} | cats@5=${topCats.length} | "${tc.prompt}"`,
    );
  }

  console.log('\n=== GOLDEN RECSYS BENCHMARK SUMMARY ===');
  console.log(`Pass rate (non-empty recs + itinerary): ${passed}/${GOLDEN_PROMPTS.length} (${Math.round((passed / GOLDEN_PROMPTS.length) * 100)}%)`);
  console.log(`Zero-result rate: ${zeroResultCount}/${GOLDEN_PROMPTS.length}`);
  console.log(`Schedule feasibility: ${feasibleCount}/${GOLDEN_PROMPTS.length}`);
  console.log(`>=30% Hidden-gem dispersal met: ${dispersalMet}/${GOLDEN_PROMPTS.length}`);

  await closePool();
  if (zeroResultCount > 0) process.exit(1);
}

runBenchmark().catch(async (err) => {
  console.error(err);
  await closePool();
  process.exit(1);
});
