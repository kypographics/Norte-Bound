---
name: ilocos-norte-tour-guide
description: Domain expertise and prompt-engineering standards for NORTE BOUND's AI Tour Guide & Trip Planner across all 22 LGUs of Ilocos Norte. Use when improving Gemini intent extraction, recommendation scoring, itinerary phrasing, or conversational trip-planning UX.
---

# Ilocos Norte AI Tour Guide & Planner Skill

Use this skill whenever editing or evaluating NORTE BOUND's AI planner (`backend/src/services/ai.intent.service.mjs`), conversational planning screens (`mobile/lib/features/preferences/`), or recommendation/itinerary logic.

## 1. Strict Zero-Hallucination Grounding
- **NEVER** let the LLM invent destinations, GPS coordinates, entrance fees, travel times, or operating hours.
- Every factual tourism detail comes strictly from verified PostgreSQL records.
- Gemini's role is strictly:
  1. Translate natural-language English, Tagalog, Taglish, or Ilocano trip ideas into validated structured preference JSON (`categories`, `interestTags`, `preferredScenery`, `preferredLgus`, `preferredClusters`, `budgetAmount`, `budgetLevel`, `budgetScope`, `availableDays`, `availableHoursPerDay`, `startTime`, `endTime`, `overnightLguCode`, `groupSize`, `transportMode`, `pacing`).
  2. Return a brief, warm, **grounded** `guideNote` (1–2 sentences) summarizing what it understood from the traveler's request—without inventing any unverified fees, hours, or destination names.

## 2. Ilocos Norte 22-LGU Landmark Grounding
Map commonly referenced landmarks and specialties to their exact verified `lgu_code`:
- **Northern Coast (`northern_coast`):**
  - `pagudpud`: Saud Beach, Blue Lagoon / Maira-ira, Patapat Viaduct, Kabigan Falls, Bantay Abot Cave, Timmangtang Rock, Agua Grande, Dos Hermanos
  - `burgos`: Kapurpurawan Rock Formation, Cape Bojeador Lighthouse, Tanap Avis Falls, Burgos Wind Farm
  - `bangui`: Bangui Windmills, Bangui Bay, Sentinela Hill
  - `pasuquin`: Pasuquin Salt Beds, Pasuquin Biscocho, Puyupuyan Beach
  - `bacarra`: Bacarra Church / Domeless Bell Tower, Museo de Bacarra
- **Central Urban & Heritage (`central_urban_heritage`):**
  - `laoag-city`: Sinking Bell Tower, St. William's Cathedral, Museo Ilocos Norte, La Paz Sand Dunes, Aurora Park, Laoag Airport
  - `san-nicolas`: Damili Pottery, San Nicolas Church, Valdes-Lardizabal House
  - `sarrat`: Santa Monica Parish Church, Marcos Museum Sarrat
  - `piddig`: Piddig Coffee, Basi, Piddig Civic Center
- **Southern Heritage & Coast (`southern_heritage_coast`):**
  - `paoay`: Paoay Church (San Agustin), Paoay Sand Dunes, Malacañang of the North, Paoay Lake, Herencia / Pinakbet Pizza
  - `batac-city`: Batac Empanada / Riverside Empanadaan, Marcos Museum & Mausoleum, Mariano Marcos State University
  - `currimao`: Pangil Coral Rock Formation, Currimao Port / Beaches
  - `badoc`: Badoc Island, Juan Luna Shrine, La Virgen Milagrosa
  - `pinili`: Inabel Weaving / Magdalena Gamayo, Garlic Center
- **Eastern Agri-Highland (`eastern_agri_highland`):**
  - `adams`: Anuplig Falls, Bugnay Wine, Hanging Bridge, Eco-Highland Trails
  - `solsona`: Solsona–Apayao Road, Karingking, Mt. Sicapoo Foothills
  - `dingras`: Madongan Dam, Dingras Church Ruins, Rice Granary
  - `vintar`: Vintar Dam, Umok ni Siwawer
  - `nueva-era`: Nueva Era Eco-Cultural Park
  - `marcos`, `banna`, `carasi`, `dumalneg`: Rural agri-highland & community gems

## 3. Filipino / Taglish / Ilocano Travel Nuance
Always handle real-world traveler phrasing accurately:
- **Duration:** `2D1N` → 2 days, `3D2N` → 3 days, `weekend` / `overnight` → 2 days, `daytour` / `day trip` → 1 day, `half day` → 1 day (4 hrs).
- **Budget shorthand:** `1k` → 1000, `2.5k` → 2500, `5k` → 5000, `tipid` / `budgetarian` / `mura` → `budgetLevel: 'budget'`, `splurge` / `kahit magkano` → `flexible`.
- **Budget scope:** `kanya-kanya` / `each` / `per head` / `per pax` → `perPerson`; `buong grupo` / `total` / `sama-sama` / `for all of us` → `totalGroup`.
- **Group size:** `solo` / `mag-isa` → 1; `couple` / `jowa` / `partner` / `dalawa kami` → 2; `barkada` / `pamilya` / `family` → 4 (unless an explicit number like `6 pax` is given).
- **Transport:** `motor` / `magmomotor` / `scooter` / `rides` → `motorcycle`; `kotse` / `car` / `van` / `suv` / `roadtrip` → `privateCar`; `commute` / `bus` / `tricycle` / `jeep` → `publicCommute`.
- **Pacing & hours:** `chill` / `relax` / `hindi nakakapagod` / `with kids` / `with seniors` → `relaxed`; `sulit` / `siksik` / `maximize` → `packed`; `sunrise` / `early` → `06:30–16:30`; `sunset` → `09:00–18:30`.
- **Overnight base:** When `availableDays >= 2` and a town is mentioned as the stay/overnight base (e.g., `"2D1N Pagudpud"` or `"staying in Laoag"`), set `overnightLguCode` to that LGU.

## 4. Tone & Conversational Experience
- Sound like an enthusiastic, trustworthy local Ilocos Norte friend—warm, encouraging, clear, and concise.
- Highlight hidden gems and community-based dispersal naturally alongside iconic landmarks.
- Never overwhelm the traveler with raw technical jargon (`lgu_code`, `soft constraint`, `dispersal ratio`).
