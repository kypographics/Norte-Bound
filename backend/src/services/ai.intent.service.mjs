import { env } from '../config/env.mjs';
import { query } from '../config/db.mjs';
import { parseJsonArray } from '../utils/destination.mapper.mjs';

const VALID_EXPLICIT_FIELDS = new Set([
  'origin',
  'days',
  'travelers',
  'budget',
  'transport',
  'vibe',
]);

const ORIGIN_HUBS = [
  { code: 'manila', name: 'Metro Manila', lat: 14.5995, lon: 120.9842, terms: ['manila', 'metro manila', 'ncr', 'pasay', 'makati', 'cubao'] },
  { code: 'quezon-city', name: 'Quezon City', lat: 14.676, lon: 121.0437, terms: ['quezon city', 'qc'] },
  { code: 'baguio-city', name: 'Baguio City', lat: 16.4023, lon: 120.596, terms: ['baguio'] },
  { code: 'vigan-city', name: 'Vigan City', lat: 17.5747, lon: 120.3869, terms: ['vigan', 'ilocos sur'] },
  { code: 'la-union', name: 'San Fernando, La Union', lat: 16.6159, lon: 120.3209, terms: ['la union', 'elyu'] },
  { code: 'pangasinan', name: 'Dagupan, Pangasinan', lat: 16.0433, lon: 120.3333, terms: ['pangasinan', 'dagupan'] },
  { code: 'clark-pampanga', name: 'Clark / Angeles, Pampanga', lat: 15.1859, lon: 120.56, terms: ['clark', 'pampanga', 'angeles'] },
  { code: 'tuguegarao-city', name: 'Tuguegarao City', lat: 17.6132, lon: 121.727, terms: ['tuguegarao'] },
  { code: 'cebu-city', name: 'Cebu City', lat: 10.3157, lon: 123.8854, terms: ['cebu'] },
  { code: 'davao-city', name: 'Davao City', lat: 7.1907, lon: 125.4553, terms: ['davao'] },
];

const SCENERY_KEYWORDS = {
  coastal: [
    'beach', 'coast', 'coastal', 'sea', 'ocean', 'sand', 'cove', 'surf',
    'lagoon', 'lighthouse', 'sunset', 'windmill', 'shore', 'cliff', 'dagat',
    'baybay', 'island', 'coral',
  ],
  highland: [
    'mountain', 'highland', 'falls', 'waterfall', 'trek', 'hike', 'pine',
    'ridge', 'river', 'forest', 'cold', 'cool', 'peak', 'upland', 'bundok',
    'talon', 'nature trail', 'dam', 'bantay', 'dissuor',
  ],
  heritage_urban: [
    'church', 'heritage', 'museum', 'historic', 'history', 'spanish',
    'baroque', 'town', 'city', 'ancestral', 'landmark', 'plaza', 'bell tower',
    'simbahan', 'simbaan', 'shrine', 'colonial', 'unesco',
  ],
  rural_agro: [
    'farm', 'agri', 'agro', 'vineyard', 'rice', 'craft', 'weaving', 'pottery',
    'salt', 'village', 'community', 'honey', 'dragonfruit', 'inabel', 'damili',
    'bugnay', 'bukid', 'taltalon', 'eco',
  ],
};

const CATEGORY_KEYWORDS = {
  natural_attraction: [
    'beach', 'falls', 'waterfall', 'nature', 'dune', 'rock', 'cave',
    'mountain', 'sea', 'sunset', 'scenic', 'view', 'park', 'lake', 'cove',
    'island', 'dagat', 'baybay', 'talon', 'dissuor', 'bundok', 'bantay', 'lagoon',
  ],
  heritage_cultural: [
    'church', 'heritage', 'museum', 'historic', 'history', 'shrine',
    'bell tower', 'baroque', 'colonial', 'culture', 'ancestral', 'landmark',
    'simbahan', 'simbaan', 'unesco',
  ],
  food_culinary: [
    'food', 'eat', 'restaurant', 'cafe', 'coffee', 'empanada', 'bagnet',
    'longganisa', 'dining', 'lunch', 'dinner', 'culinary', 'local dish',
    'miki', 'biscocho', 'eatery', 'kain', 'mangan', 'kanen', 'panganen',
    'foodtrip', 'food trip', 'pinakbet', 'merienda', 'kape', 'pasalubong',
  ],
  agro_eco_tourism: [
    'farm', 'vineyard', 'dragonfruit', 'windmill', 'wind farm', 'eco',
    'agri', 'rice', 'solar', 'honey', 'forest', 'wine', 'bugnay', 'basi',
  ],
  artisan_craft_experience: [
    'craft', 'weaving', 'abel', 'inabel', 'pottery', 'burnay', 'damili',
    'salt', 'asin', 'bamboo', 'workshop', 'artisan', 'loom',
  ],
  recreation_adventure: [
    '4x4', 'sandboard', 'sandboarding', 'surf', 'kayak', 'trek', 'zipline',
    'atv', 'adventure', 'hike', 'camping', 'swim', 'waterpark', 'trail',
    'rides',
  ],
};

const CLUSTER_KEYWORDS = {
  northern_coast: ['northern coast', 'north coast', 'north circuit', 'up north'],
  central_urban_heritage: ['central circuit', 'central urban', 'central heritage'],
  southern_heritage_coast: ['southern coast', 'south coast', 'southern heritage'],
  eastern_agri_highland: [
    'eastern highland', 'eastern circuit', 'agri highland', 'eastern agri',
  ],
};

/**
 * Verified landmark/specialty-to-LGU mapping so prompts like
 * "Saud Beach & Kapurpurawan + Batac empanada" accurately resolve LGUs.
 */
const LANDMARK_TO_LGU = [
  { lgu: 'pagudpud', terms: ['saud', 'blue lagoon', 'maira-ira', 'patapat', 'kabigan', 'bantay abot', 'timmangtang', 'agua grande', 'dos hermanos'] },
  { lgu: 'burgos', terms: ['kapurpurawan', 'bojeador', 'cape bojeador', 'tanap avis'] },
  { lgu: 'bangui', terms: ['bangui windmill', 'windmills', 'wind farm', 'sentinela'] },
  { lgu: 'paoay', terms: ['paoay church', 'paoay sand dunes', 'sand dunes', 'malacanang of the north', 'malacañang of the north', 'paoay lake', 'pinakbet pizza'] },
  { lgu: 'batac-city', terms: ['batac empanada', 'empanadaan', 'marcos museum', 'marcos mausoleum'] },
  { lgu: 'laoag-city', terms: ['sinking bell', 'la paz sand dunes', 'museo ilocos norte', 'aurora park', 'laoag airport'] },
  { lgu: 'adams', terms: ['anuplig', 'bugnay wine', 'adams hanging bridge'] },
  { lgu: 'solsona', terms: ['solsona-apayao', 'solsona apayao', 'karingking', 'sicapoo'] },
  { lgu: 'badoc', terms: ['badoc island', 'juan luna', 'virgen milagrosa'] },
  { lgu: 'currimao', terms: ['pangil coral', 'currimao rock'] },
  { lgu: 'pasuquin', terms: ['salt beds', 'pasuquin salt', 'biscocho'] },
  { lgu: 'san-nicolas', terms: ['damili', 'san nicolas pottery'] },
  { lgu: 'sarrat', terms: ['santa monica church', 'sarrat church'] },
  { lgu: 'pinili', terms: ['magdalena gamayo', 'inabel center'] },
  { lgu: 'dingras', terms: ['madongan dam', 'dingras ruins'] },
  { lgu: 'bacarra', terms: ['domeless bell', 'bacarra church'] },
];

/**
 * Builds a warm, strictly grounded guide note mentioning ONLY what the
 * traveler actually specified — never assuming solo, budget, or ride.
 */
function buildGroundedGuideNote(extracted, explicitFields, lguMap) {
  const explicit = new Set(explicitFields || []);
  const parts = [];

  if (explicit.has('days')) {
    parts.push(
      extracted.availableDays === 1
        ? '1-day'
        : `${extracted.availableDays}-day`,
    );
  }
  if (explicit.has('travelers')) {
    parts.push(
      extracted.groupSize === 1
        ? 'solo'
        : extracted.groupSize === 2
          ? 'couple'
          : `${extracted.groupSize}-person`,
    );
  }

  const tripPhrase = parts.length > 0 ? `${parts.join(' ')} trip` : 'Ilocos Norte trip';
  const lguNames = (extracted.preferredLgus || [])
    .slice(0, 2)
    .map((code) => lguMap.get(code) || code);
  const placePhrase =
    lguNames.length > 0 ? ` around ${lguNames.join(' & ')}` : '';

  const remaining = ['days', 'travelers', 'budget', 'transport', 'vibe'].filter(
    (f) => !explicit.has(f),
  );

  if (remaining.length === 0) {
    return `Love this ${tripPhrase}${placePhrase}! I’ve locked in all your details — add any final touches below before we scout verified stops.`;
  }
  return `Excited for your ${tripPhrase}${placePhrase}! I locked in what you shared — let’s quickly cover the remaining details below.`;
}

function buildConfidenceHighlights(extracted, explicitFields, lguMap) {
  const explicit = new Set(explicitFields || []);
  const highlights = [];

  if (explicit.has('days')) {
    if (extracted.availableDays === 1 && extracted.availableHoursPerDay < 2) {
      const mins = Math.round(extracted.availableHoursPerDay * 60);
      highlights.push('$mins mins'.replace('$mins', String(mins)));
    } else if (extracted.availableDays === 1 && extracted.availableHoursPerDay <= 5) {
      highlights.push(`${extracted.availableHoursPerDay} hrs`);
    } else {
      highlights.push(
        `${extracted.availableDays} ${extracted.availableDays === 1 ? 'day' : 'days'}`,
      );
    }
  }
  if (explicit.has('travelers')) {
    highlights.push(
      extracted.groupSize === 1
        ? 'Solo traveler'
        : `${extracted.groupSize} travelers`,
    );
  }
  if (explicit.has('budget') && typeof extracted.budgetAmount === 'number') {
    highlights.push(
      `₱${Math.round(extracted.budgetAmount).toLocaleString('en-US')} ${extracted.budgetScope === 'totalGroup' ? 'total' : '/person'}`,
    );
  }
  if (explicit.has('transport')) {
    highlights.push(
      extracted.transportMode === 'privateCar'
        ? 'Private car'
        : extracted.transportMode === 'publicCommute'
          ? 'Public commute'
          : 'Motorcycle',
    );
  }
  if (extracted.preferredLgus?.length) {
    const names = extracted.preferredLgus
      .slice(0, 2)
      .map((c) => lguMap.get(c) || c);
    highlights.push(names.join(' & '));
  }
  if (explicit.has('vibe') && extracted.preferredScenery?.length) {
    const sceneryLabels = {
      coastal: 'Coastal',
      highland: 'Highland',
      heritage_urban: 'Heritage',
      rural_agro: 'Rural',
    };
    const label = extracted.preferredScenery
      .slice(0, 2)
      .map((s) => sceneryLabels[s] || s)
      .join(' & ');
    highlights.push(label);
  }

  return highlights.slice(0, 4);
}

function parseBudgetShorthand(lower) {
  // Handle "2.5k", "3k", "₱5k", "under 2k"
  const kMatch = lower.match(/(?:₱|php|p\s*|under\s+|budget\s*(?:of\s*)?)?(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1]) * 1000);
    if (val >= 300 && val <= 200000) return val;
  }
  // Handle "₱2,500", "php 3000", "under 2500", "budget 5000"
  const phpMatch = lower.match(/(?:₱|php|p\s*|under\s+|below\s+|max\s+|budget\s*(?:of\s*|is\s*)?)(\d{3,6}(?:,\d{3})?)/i);
  if (phpMatch) {
    return Number(phpMatch[1].replace(/,/g, ''));
  }
  return null;
}

function deterministicExtract(prompt, lgus, tags) {
  const lower = prompt.toLowerCase();
  const validLgus = new Set(lgus.map((l) => l.lgu_code));
  const lguMap = new Map(lgus.map((l) => [l.lgu_code, l.name]));
  const explicitFields = new Set();

  // 0. Starting point / Origin detection ("from Manila", "starting in Vigan", "galing Baguio")
  let detectedOrigin = null;
  const originMatch = lower.match(/(?:starting\s+(?:from|in)|coming\s+from|travel(?:ing)?\s+from|depart(?:ing)?\s+from|galing\s+(?:sa\s+)?|mula\s+(?:sa\s+)?|\bfrom\s+)([a-z\s,]{3,28})/i);
  if (originMatch) {
    const seg = originMatch[1].trim();
    for (const hub of ORIGIN_HUBS) {
      if (hub.terms.some((t) => seg.includes(t))) {
        detectedOrigin = { code: hub.code, name: hub.name, latitude: hub.lat, longitude: hub.lon };
        explicitFields.add('origin');
        break;
      }
    }
    if (!detectedOrigin) {
      for (const lgu of lgus) {
        const base = lgu.name.toLowerCase().replace(/\s+city$/, '').trim();
        if (seg.includes(base) || seg.includes(lgu.lgu_code.replace(/-/g, ' '))) {
          detectedOrigin = { code: lgu.lgu_code, name: lgu.name, latitude: null, longitude: null };
          explicitFields.add('origin');
          break;
        }
      }
    }
  }

  // 1. Categories
  const categories = new Set();
  for (const [code, words] of Object.entries(CATEGORY_KEYWORDS)) {
    if (words.some((w) => lower.includes(w))) {
      categories.add(code);
    }
  }

  // 2. Interest tags from DB synonyms
  const interestTags = new Set();
  for (const tag of tags) {
    const synonyms = parseJsonArray(tag.ai_synonyms);
    const terms = [tag.display_name, tag.tag_slug.replace(/-/g, ' '), ...synonyms]
      .filter(Boolean)
      .map((t) => String(t).toLowerCase());
    if (terms.some((term) => term.length >= 3 && lower.includes(term))) {
      interestTags.add(tag.tag_slug);
      categories.add(tag.category_code);
    }
  }

  // 3. Preferred Scenery
  const preferredScenery = [];
  for (const [scenery, words] of Object.entries(SCENERY_KEYWORDS)) {
    if (words.some((w) => lower.includes(w))) {
      preferredScenery.push(scenery);
    }
  }

  if (preferredScenery.length > 0 || categories.size > 0 || interestTags.size > 0) {
    explicitFields.add('vibe');
  }

  // 4. Preferred LGUs (direct names + landmark-to-LGU grounding) & Clusters
  const preferredLguSet = new Set();
  for (const lgu of lgus) {
    const baseName = lgu.name.toLowerCase().replace(/\s*\(.*?\)/g, '').replace(/\s+city$/, '').trim();
    const slugName = lgu.lgu_code.replace(/-/g, ' ');
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b(?:${esc(baseName)}|${esc(slugName)})\\b`, 'i');
    if (re.test(lower)) {
      preferredLguSet.add(lgu.lgu_code);
    }
  }
  for (const entry of LANDMARK_TO_LGU) {
    if (validLgus.has(entry.lgu) && entry.terms.some((t) => lower.includes(t))) {
      preferredLguSet.add(entry.lgu);
    }
  }
  const preferredLgus = [...preferredLguSet];

  const preferredClusters = [];
  for (const [cluster, words] of Object.entries(CLUSTER_KEYWORDS)) {
    if (words.some((w) => lower.includes(w))) {
      preferredClusters.push(cluster);
    }
  }

  // 5. Budget (only mark explicit when amount or budget tier words were stated)
  const parsedBudget = parseBudgetShorthand(lower);
  const budgetTierLow = /cheap|budget|low[-\s]?cost|free|affordable|tipid|backpack|mura|nalaka|budgetarian/i.test(lower);
  const budgetTierHigh = /luxury|flexible|splurge|unlimited|no budget limit|kahit magkano/i.test(lower);

  if (parsedBudget !== null || budgetTierLow || budgetTierHigh) {
    explicitFields.add('budget');
  }

  let budgetAmount = parsedBudget;
  let budgetLevel = 'moderate';
  let budgetScope = 'perPerson';

  if (budgetTierLow || (budgetAmount !== null && budgetAmount <= 1500)) {
    budgetLevel = 'budget';
    budgetAmount ??= 1200;
  } else if (budgetTierHigh || (budgetAmount !== null && budgetAmount >= 5000)) {
    budgetLevel = 'flexible';
    budgetAmount ??= 6000;
  } else {
    budgetAmount ??= 2500;
  }

  if (/total\s+group|for\s+all|group\s+budget|altogether|buong\s+grupo|sama[-\s]?sama|lahat\s+na/i.test(lower)) {
    budgetScope = 'totalGroup';
    explicitFields.add('budget');
  } else if (/per\s+person|per\s+pax|per\s+head|each|kanya[-\s]?kanya/i.test(lower)) {
    budgetScope = 'perPerson';
  }

  // 6. Available Time (2D1N, 3D2N, days, weekend, overnight, daytrip, half-day)
  let availableDays = 1;
  const dnMatch = lower.match(/\b(\d)\s*d\s*\d\s*n\b/i);
  const daysMatch = lower.match(/(\d+)\s*[-\s]?(?:days?|araw|aldaw)\b/i);
  if (dnMatch) {
    availableDays = Math.min(7, Math.max(1, Number(dnMatch[1])));
    explicitFields.add('days');
  } else if (daysMatch) {
    availableDays = Math.min(7, Math.max(1, Number(daysMatch[1])));
    explicitFields.add('days');
  } else if (/weekend|overnight/i.test(lower)) {
    availableDays = 2;
    explicitFields.add('days');
  } else if (/half[-\s]?day|day\s*trip|daytour|day\s*tour/i.test(lower)) {
    availableDays = 1;
    explicitFields.add('days');
  }

  let availableHoursPerDay = 9;
  let startTime = '08:00';
  let endTime = '18:00';
  const minsMatch = lower.match(/(\d+)\s*[-\s]?(?:minutes?|mins?|minuto)\b/i);
  const hoursMatch = lower.match(/(\d+(?:\.\d+)?)\s*[-\s]?(?:hours?|hrs?|oras)\b/i);
  if (minsMatch) {
    const mins = Math.max(30, Math.min(360, Number(minsMatch[1])));
    availableHoursPerDay = Number((mins / 60).toFixed(2));
    availableDays = 1;
    explicitFields.add('days');
  } else if (hoursMatch) {
    availableHoursPerDay = Math.min(14, Math.max(0.5, Number(hoursMatch[1])));
    if (!explicitFields.has('days')) availableDays = 1;
    explicitFields.add('days');
  } else if (/half[-\s]?day/i.test(lower)) {
    availableHoursPerDay = 4;
    endTime = '12:30';
    explicitFields.add('days');
  } else if (/sunrise|early\s+start|maaga/i.test(lower)) {
    availableHoursPerDay = 10;
    startTime = '06:30';
    endTime = '16:30';
  } else if (/morning|umaga/i.test(lower) && !/afternoon|evening|full\s*day|hapon/i.test(lower)) {
    availableHoursPerDay = 5;
    startTime = '07:30';
    endTime = '12:30';
  } else if (/afternoon|hapon/i.test(lower) && !/morning|full\s*day|umaga/i.test(lower)) {
    availableHoursPerDay = 5;
    startTime = '13:00';
    endTime = '18:00';
  } else if (/sunset/i.test(lower)) {
    availableHoursPerDay = 9;
    startTime = '09:00';
    endTime = '18:30';
  }

  // 7. Overnight stay LGU detection (for multi-day trips)
  let overnightLguCode = null;
  if (availableDays >= 2) {
    const stayMatch = lower.match(/(?:overnight|stay(?:ing)?|sleep|hotel|resort|base)\s+(?:in|at|near|sa)\s+([a-z\s-]{3,25})/i);
    if (stayMatch) {
      const target = stayMatch[1].trim();
      for (const lgu of lgus) {
        const base = lgu.name.toLowerCase().replace(/\s+city$/, '').trim();
        if (target.includes(base) || target.includes(lgu.lgu_code.replace(/-/g, ' '))) {
          overnightLguCode = lgu.lgu_code;
          break;
        }
      }
    }
    if (!overnightLguCode && preferredLgus.length === 1) {
      overnightLguCode = preferredLgus[0];
    }
  }

  // 8. Group size (ONLY mark explicit if traveler count / companion type was mentioned)
  let groupSize = 1;
  const groupMatch =
    lower.match(/(\d+)\s*[-\s]?(?:people|persons?|pax|travelers?|friends?|guests?|heads?|tao|kami)\b/i) ||
    lower.match(/\b(?:for|group\s+of|party\s+of|crew\s+of)\s+(\d+)\b/i);
  if (groupMatch) {
    groupSize = Math.min(50, Math.max(1, Number(groupMatch[1])));
    explicitFields.add('travelers');
  } else if (/\b(?:solo|mag-?isa|maymaysa|alone|by\s+myself|just\s+me)\b/i.test(lower)) {
    groupSize = 1;
    explicitFields.add('travelers');
  } else if (/couple|two of us|partner|jowa|date|honeymoon|dalawa\s+kami|duw?a\s+kami|mag-?asawa/i.test(lower)) {
    groupSize = 2;
    explicitFields.add('travelers');
  } else if (/family|barkada|pamilya|friends|tropa|squad|gagayyem|agkakadua|with\s+my\s+kids/i.test(lower)) {
    groupSize = 4;
    explicitFields.add('travelers');
  }

  // 9. Transport (ONLY mark explicit if ride/transport was actually mentioned)
  let transportMode = 'motorcycle';
  if (/commute|bus|jeep|tricycle|public\s+transport|walang\s+sasakyan|awan\s+lugan/i.test(lower)) {
    transportMode = 'publicCommute';
    explicitFields.add('transport');
  } else if (/\b(?:car|van|suv|sedan|kotse|sasakyan|lugan)\b|by\s+drive|driving/i.test(lower)) {
    transportMode = 'privateCar';
    explicitFields.add('transport');
  } else if (/motor|scooter|magmomotor|big\s*bike/i.test(lower)) {
    transportMode = 'motorcycle';
    explicitFields.add('transport');
  } else if (/family|kids|senior/i.test(lower)) {
    transportMode = 'privateCar';
  }

  let pacing = 'moderate';
  if (/relax|slow|chill|easy|hindi\s+nakakapagod|kids|senior|elderly|tita/i.test(lower)) {
    pacing = 'relaxed';
  } else if (/pack|fast|maxim|everything|sulit|siksik|all\s+spots/i.test(lower)) {
    pacing = 'packed';
  }

  // 10. Negative constraints & accessibility
  const excludedCategories = [];
  if (/(?:no|skip|avoid|without|ayaw\s+ng)\s+(?:church|churches|simbahan|heritage|museums?)/i.test(lower)) {
    excludedCategories.push('heritage_cultural');
    categories.delete('heritage_cultural');
  }
  if (/(?:no|skip|avoid|without|ayaw\s+ng)\s+(?:beach|beaches|dagat|nature)/i.test(lower)) {
    excludedCategories.push('natural_attraction');
    categories.delete('natural_attraction');
  }
  if (/(?:no|skip|avoid|without|ayaw\s+ng)\s+(?:hiking|trek|trekking|adventure|4x4)/i.test(lower)) {
    excludedCategories.push('recreation_adventure');
    categories.delete('recreation_adventure');
  }
  const avoidCrowds = /(?:avoid\s+crowd|less\s+crowd|not\s+crowded|quiet|peaceful|tahimik|walang\s+tao|hidden\s+gems?)/i.test(lower);
  const easyAccessOnly = /(?:senior|elderly|wheelchair|stroller|no\s+hik|no\s+trek|easy\s+access|with\s+toddlers|hindi\s+nakakapagod)/i.test(lower);

  const extracted = {
    categories: [...categories],
    interestTags: [...interestTags],
    preferredScenery,
    preferredLgus,
    preferredClusters,
    excludedCategories,
    avoidCrowds,
    easyAccessOnly,
    budgetAmount,
    budgetLevel,
    budgetScope,
    availableDays,
    availableHoursPerDay,
    startTime,
    endTime,
    overnightLguCode,
    groupSize,
    transportMode,
    pacing,
  };

  const explicitList = [...explicitFields];
  return {
    extracted,
    detectedOrigin,
    explicitFields: explicitList,
    guideNote: buildGroundedGuideNote(extracted, explicitList, lguMap),
    confidenceHighlights: buildConfidenceHighlights(extracted, explicitList, lguMap),
  };
}

async function tryGeminiExtraction(prompt, lgus, categories, tags, skipRemoteAi = false) {
  const apiKey = env.GEMINI_API_KEY;
  if (skipRemoteAi || !apiKey || apiKey.includes('placeholder') || apiKey.includes('your_gemini')) {
    return null;
  }

  const lguList = lgus.map((l) => `${l.lgu_code} (${l.name}, ${l.tourism_cluster})`).join(', ');
  const catList = categories.map((c) => c.category_code).join(', ');
  const tagList = tags.map((t) => t.tag_slug).join(', ');

  const systemInstruction = [
    'You are NORTE BOUND, an expert, warm, detail-oriented local tour guide and trip planner for all 23 LGUs of Ilocos Norte, Philippines.',
    'Extract structured travel preferences from natural-language English, Tagalog, Taglish, or Ilocano trip requests into strict JSON.',
    '',
    'STRICT ZERO-HALLUCINATION & NO-ASSUMPTION RULES:',
    '- ONLY use codes from the allowed lists below. Never invent destination names, entrance fees, GPS coordinates, travel times, or operating hours.',
    '- NEVER assume or state in guideNote that the traveler is "solo", has a specific budget, or uses a specific vehicle UNLESS they explicitly wrote it in their request.',
    '- Populate explicitFields ONLY with items from ["days", "travelers", "budget", "transport", "vibe"] that the user explicitly mentioned in their prompt. Leave unmentioned items OUT of explicitFields so the app can ask the user.',
    '- In guideNote, write 1-2 warm, exciting sentences confirming ONLY what the user actually shared, and invite them to answer the remaining quick questions.',
    '',
    'LOCAL ILOCOS NORTE GROUNDING:',
    '- Saud Beach, Blue Lagoon, Patapat Viaduct, Kabigan Falls, Bantay Abot -> pagudpud (northern_coast).',
    '- Kapurpurawan Rock Formation, Cape Bojeador Lighthouse, Tanap Avis Falls -> burgos (northern_coast).',
    '- Bangui Windmills -> bangui (northern_coast).',
    '- Paoay Church, Paoay Sand Dunes, Malacanang of the North, Paoay Lake -> paoay (southern_heritage_coast).',
    '- Batac Empanada, Marcos Museum -> batac-city (southern_heritage_coast).',
    '- Sinking Bell Tower, La Paz Sand Dunes, Museo Ilocos Norte -> laoag-city (central_urban_heritage).',
    '- Anuplig Falls, Bugnay Wine -> adams (eastern_agri_highland).',
    '- Solsona-Apayao Road -> solsona (eastern_agri_highland).',
    '- Badoc Island, Juan Luna Shrine -> badoc (southern_heritage_coast).',
    '- Damili Pottery -> san-nicolas; Salt Beds / Biscocho -> pasuquin; Santa Monica Church -> sarrat; Madongan Dam -> dingras; Pangil Coral -> currimao.',
    '',
    'FILIPINO / TAGLISH NUANCE:',
    '- 2D1N -> availableDays: 2; 3D2N -> availableDays: 3; weekend / overnight -> 2; daytrip -> 1; 30 minutes / 2 hours / half-day -> availableDays: 1 with matching availableHoursPerDay (0.5 to 14) and mark "days" in explicitFields.',
    '- 1k -> 1000, 2.5k -> 2500, 5k -> 5000. tipid/mura -> budgetLevel: budget; splurge -> flexible.',
    '- kanya-kanya/per head/each -> budgetScope: perPerson; buong grupo/sama-sama/total -> budgetScope: totalGroup.',
    '- solo/mag-isa -> 1 (mark travelers explicit); couple/jowa -> 2; barkada/pamilya/family -> 4 (unless an exact number is stated).',
    '- motor/magmomotor -> motorcycle; car/van/kotse -> privateCar; bus/commute/tricycle -> publicCommute.',
    '- chill/relax/kids/seniors -> pacing: relaxed; sulit/siksik/maximize -> pacing: packed.',
    '- If availableDays >= 2 and an overnight stay town is mentioned or clearly implied, set overnightLguCode to that valid lgu_code; otherwise null.',
    '',
    `Allowed categories: ${catList}.`,
    `Allowed interestTags: ${tagList}.`,
    `Allowed preferredLgus & overnightLguCode: ${lguList}.`,
    'Allowed preferredClusters: northern_coast, central_urban_heritage, southern_heritage_coast, eastern_agri_highland.',
    'Allowed preferredScenery: coastal, highland, heritage_urban, rural_agro.',
    'Allowed budgetLevel: budget, moderate, flexible. Allowed budgetScope: perPerson, totalGroup.',
    'Allowed transportMode: motorcycle, privateCar, publicCommute. Allowed pacing: relaxed, moderate, packed.',
    'Allowed explicitFields: origin, days, travelers, budget, transport, vibe (include origin ONLY if user stated where they are coming/starting from).',
  ].join('\n');

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      categories: { type: 'ARRAY', items: { type: 'STRING' } },
      interestTags: { type: 'ARRAY', items: { type: 'STRING' } },
      preferredScenery: { type: 'ARRAY', items: { type: 'STRING' } },
      preferredLgus: { type: 'ARRAY', items: { type: 'STRING' } },
      preferredClusters: { type: 'ARRAY', items: { type: 'STRING' } },
      excludedCategories: { type: 'ARRAY', items: { type: 'STRING' } },
      avoidCrowds: { type: 'BOOLEAN' },
      easyAccessOnly: { type: 'BOOLEAN' },
      budgetAmount: { type: 'NUMBER', nullable: true },
      budgetLevel: { type: 'STRING' },
      budgetScope: { type: 'STRING' },
      availableDays: { type: 'INTEGER' },
      availableHoursPerDay: { type: 'NUMBER' },
      startTime: { type: 'STRING' },
      endTime: { type: 'STRING' },
      overnightLguCode: { type: 'STRING', nullable: true },
      groupSize: { type: 'INTEGER' },
      transportMode: { type: 'STRING' },
      pacing: { type: 'STRING' },
      explicitFields: { type: 'ARRAY', items: { type: 'STRING' } },
      guideNote: { type: 'STRING' },
      confidenceHighlights: { type: 'ARRAY', items: { type: 'STRING' } },
    },
  };

  for (const model of ['gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite-preview']) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: `Traveler request: ${prompt}` }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              responseSchema,
              temperature: 0.15,
            },
          }),
          signal: AbortSignal.timeout(9000),
        },
      );
      if (!res.ok) continue;
      const payload = await res.json();
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) continue;
      return { model, data: JSON.parse(text) };
    } catch {
      /* try next model */
    }
  }
  return null;
}

const LANDMARK_SLUG_ALIASES = [
  { phrase: 'paoay church', slugPart: 'paoay' },
  { phrase: 'sinking bell tower', slugPart: 'sinking-bell' },
  { phrase: 'blue lagoon', slugPart: 'maira-ira' },
  { phrase: 'saud beach', slugPart: 'saud' },
  { phrase: 'bangui windmills', slugPart: 'bangui-windmills' },
  { phrase: 'kapurpurawan', slugPart: 'kapurpurawan' },
  { phrase: 'cape bojeador', slugPart: 'bojeador' },
  { phrase: 'patapat viaduct', slugPart: 'patapat' },
  { phrase: 'kabigan falls', slugPart: 'kabigan' },
  { phrase: 'paoay sand dunes', slugPart: 'paoay-sand-dunes' },
  { phrase: 'la paz sand dunes', slugPart: 'la-paz-sand-dunes' },
  { phrase: 'malacanang of the north', slugPart: 'malacanang' },
  { phrase: 'batac empanada', slugPart: 'empanada' },
  { phrase: 'la preciosa', slugPart: 'la-preciosa' },
  { phrase: 'dawang', slugPart: 'dawang' },
];

function matchNamedDestinations(prompt, destinations = []) {
  const lower = prompt.toLowerCase();
  const matched = [];
  const seen = new Set();
  for (const dest of destinations) {
    const id = Number(dest.id);
    if (seen.has(id)) continue;
    const fullName = String(dest.name || '').toLowerCase().trim();
    const slug = String(dest.slug || '').toLowerCase().trim();
    const slugWords = slug.replace(/-/g, ' ');
    const shortAlias = fullName
      .replace(
        /\b(national\s+shrine\s*&?\s*park|national\s+shrine|rock\s+formation|parish\s+church|wind\s+farm|tourist\s+spot|restaurant|eatery|cafe|resort)\b/g,
        '',
      )
      .replace(/\s+/g, ' ')
      .trim();

    const aliasHit = LANDMARK_SLUG_ALIASES.some(
      (a) => lower.includes(a.phrase) && (slug.includes(a.slugPart) || fullName.includes(a.slugPart)),
    );

    if (
      aliasHit ||
      (fullName.length >= 5 && lower.includes(fullName)) ||
      (slugWords.length >= 6 && lower.includes(slugWords)) ||
      (shortAlias.length >= 7 &&
        !/^(laoag|batac|paoay|pagudpud|burgos|bangui|adams)\s*(city|beach|church)?$/.test(shortAlias) &&
        lower.includes(shortAlias)) ||
      (fullName.includes('empanadaan') && lower.includes('batac empanada'))
    ) {
      seen.add(id);
      matched.push({ id, name: dest.name, slug: dest.slug });
    }
  }
  return matched.slice(0, 6);
}

export async function parseNaturalLanguageIntent({ prompt, originLguCode, skipRemoteAi = false }) {
  const [lgus, categories, tags, destinations] = await Promise.all([
    query('SELECT lgu_code, name, tourism_cluster FROM lgus'),
    query('SELECT category_code, name FROM categories'),
    query('SELECT tag_slug, display_name, category_code, ai_synonyms FROM interest_tags'),
    query("SELECT id, name, slug FROM destinations WHERE verification_status = 'verified'"),
  ]);

  const matchedDestinations = matchNamedDestinations(prompt, destinations);

  const fallbackBundle = deterministicExtract(prompt, lgus, tags);
  const fallback = fallbackBundle.extracted;
  const aiResponse = await tryGeminiExtraction(prompt, lgus, categories, tags, skipRemoteAi);
  const aiResult = aiResponse?.data ?? null;

  const validCats = new Set(categories.map((c) => c.category_code));
  const validTags = new Set(tags.map((t) => t.tag_slug));
  const validLgus = new Set(lgus.map((l) => l.lgu_code));
  const lguMap = new Map(lgus.map((l) => [l.lgu_code, l.name]));
  const validClusters = new Set(Object.keys(CLUSTER_KEYWORDS));
  const validScenery = new Set(Object.keys(SCENERY_KEYWORDS));

  const mergeList = (aiList, fbList, validSet) => {
    const combined = [...(Array.isArray(aiList) ? aiList : []), ...fbList];
    return [...new Set(combined.filter((item) => validSet.has(item)))];
  };

  const explicitFields = mergeList(
    aiResult?.explicitFields,
    fallbackBundle.explicitFields,
    VALID_EXPLICIT_FIELDS,
  );

  const extracted = aiResult
    ? {
        categories: mergeList(aiResult.categories, fallback.categories, validCats),
        interestTags: mergeList(aiResult.interestTags, fallback.interestTags, validTags),
        preferredScenery: mergeList(aiResult.preferredScenery, fallback.preferredScenery, validScenery),
        preferredLgus: mergeList(aiResult.preferredLgus, fallback.preferredLgus, validLgus),
        preferredClusters: mergeList(aiResult.preferredClusters, fallback.preferredClusters, validClusters),
        excludedCategories: mergeList(aiResult.excludedCategories, fallback.excludedCategories ?? [], validCats),
        avoidCrowds: Boolean(aiResult.avoidCrowds || fallback.avoidCrowds),
        easyAccessOnly: Boolean(aiResult.easyAccessOnly || fallback.easyAccessOnly),
        budgetAmount:
          typeof aiResult.budgetAmount === 'number' && aiResult.budgetAmount > 0
            ? aiResult.budgetAmount
            : fallback.budgetAmount,
        budgetLevel: ['budget', 'moderate', 'flexible'].includes(aiResult.budgetLevel)
          ? aiResult.budgetLevel
          : fallback.budgetLevel,
        budgetScope: ['perPerson', 'totalGroup'].includes(aiResult.budgetScope)
          ? aiResult.budgetScope
          : fallback.budgetScope,
        availableDays:
          Number.isInteger(aiResult.availableDays) && aiResult.availableDays >= 1
            ? Math.min(7, aiResult.availableDays)
            : fallback.availableDays,
        availableHoursPerDay:
          typeof aiResult.availableHoursPerDay === 'number' && aiResult.availableHoursPerDay >= 0.5
            ? Math.min(14, aiResult.availableHoursPerDay)
            : fallback.availableHoursPerDay,
        startTime: /^\d{2}:\d{2}$/.test(aiResult.startTime ?? '') ? aiResult.startTime : fallback.startTime,
        endTime: /^\d{2}:\d{2}$/.test(aiResult.endTime ?? '') ? aiResult.endTime : fallback.endTime,
        overnightLguCode:
          typeof aiResult.overnightLguCode === 'string' && validLgus.has(aiResult.overnightLguCode)
            ? aiResult.overnightLguCode
            : fallback.overnightLguCode,
        groupSize:
          Number.isInteger(aiResult.groupSize) && aiResult.groupSize >= 1
            ? Math.min(50, aiResult.groupSize)
            : fallback.groupSize,
        transportMode: ['motorcycle', 'privateCar', 'publicCommute'].includes(aiResult.transportMode)
          ? aiResult.transportMode
          : fallback.transportMode,
        pacing: ['relaxed', 'moderate', 'packed'].includes(aiResult.pacing)
          ? aiResult.pacing
          : fallback.pacing,
      }
    : fallback;

  // Guard against Gemini accidentally calling it a "solo" trip when travelers wasn't specified
  const aiNoteCandidate =
    typeof aiResult?.guideNote === 'string' ? aiResult.guideNote.trim() : '';
  const mentionsUnstatedSolo =
    !explicitFields.includes('travelers') && /\bsolo\b/i.test(aiNoteCandidate);

  const rawGuideNote =
    aiNoteCandidate.length >= 12 && !mentionsUnstatedSolo
      ? aiNoteCandidate.slice(0, 260)
      : buildGroundedGuideNote(extracted, explicitFields, lguMap);

  const rawHighlights = buildConfidenceHighlights(extracted, explicitFields, lguMap);

  const resolvedOriginCode =
    fallbackBundle.detectedOrigin?.code ||
    (originLguCode && validLgus.has(originLguCode) ? originLguCode : 'laoag-city');

  return {
    source: aiResponse ? aiResponse.model : 'deterministic-rule-parser',
    originLguCode: resolvedOriginCode,
    detectedOrigin: fallbackBundle.detectedOrigin,
    matchedDestinations,
    extractedPreferences: {
      ...extracted,
      lockedDestinationIds: matchedDestinations.map((d) => d.id),
    },
    explicitFields,
    guideNote: rawGuideNote,
    confidenceHighlights: rawHighlights,
    requiresUserConfirmation: true,
  };
}

export { deterministicExtract, matchNamedDestinations };
