/**
 * Build immutable Atlas v1 country catalogue, distance matrix and display TopoJSON.
 * Refuses to overwrite existing v1 outputs unless --force is passed.
 *
 * Geometry source: world-atlas@2.0.2 countries-50m (Natural Earth, public domain).
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '../../..');
const FORCE = process.argv.includes('--force');

const OUT_COUNTRIES = join(__dirname, '../src/data/countries-v1.json');
const OUT_DISTANCES = join(__dirname, '../src/data/distances-v1.json');
const OUT_TOPO = join(ROOT, 'apps/web/public/atlas/countries-50m-v1.json');

const ISO_NUMERIC_TO_A2 = {
  '004': 'AF',
  '008': 'AL',
  '012': 'DZ',
  '020': 'AD',
  '024': 'AO',
  '028': 'AG',
  '032': 'AR',
  '051': 'AM',
  '036': 'AU',
  '040': 'AT',
  '031': 'AZ',
  '044': 'BS',
  '048': 'BH',
  '050': 'BD',
  '052': 'BB',
  '112': 'BY',
  '056': 'BE',
  '084': 'BZ',
  '204': 'BJ',
  '064': 'BT',
  '068': 'BO',
  '070': 'BA',
  '072': 'BW',
  '076': 'BR',
  '096': 'BN',
  '100': 'BG',
  '854': 'BF',
  '108': 'BI',
  '132': 'CV',
  '116': 'KH',
  '120': 'CM',
  '124': 'CA',
  '140': 'CF',
  '148': 'TD',
  '152': 'CL',
  '156': 'CN',
  '170': 'CO',
  '174': 'KM',
  '178': 'CG',
  '180': 'CD',
  '188': 'CR',
  '384': 'CI',
  '191': 'HR',
  '192': 'CU',
  '196': 'CY',
  '203': 'CZ',
  '208': 'DK',
  '262': 'DJ',
  '212': 'DM',
  '214': 'DO',
  '218': 'EC',
  '818': 'EG',
  '222': 'SV',
  '226': 'GQ',
  '232': 'ER',
  '233': 'EE',
  '748': 'SZ',
  '231': 'ET',
  '242': 'FJ',
  '246': 'FI',
  '250': 'FR',
  '266': 'GA',
  '270': 'GM',
  '268': 'GE',
  '276': 'DE',
  '288': 'GH',
  '300': 'GR',
  '308': 'GD',
  '320': 'GT',
  '324': 'GN',
  '624': 'GW',
  '328': 'GY',
  '332': 'HT',
  '340': 'HN',
  '348': 'HU',
  '352': 'IS',
  '356': 'IN',
  '360': 'ID',
  '364': 'IR',
  '368': 'IQ',
  '372': 'IE',
  '376': 'IL',
  '380': 'IT',
  '388': 'JM',
  '392': 'JP',
  '400': 'JO',
  '398': 'KZ',
  '404': 'KE',
  '296': 'KI',
  '408': 'KP',
  '410': 'KR',
  '414': 'KW',
  '417': 'KG',
  '418': 'LA',
  '428': 'LV',
  '422': 'LB',
  '426': 'LS',
  '430': 'LR',
  '434': 'LY',
  '438': 'LI',
  '440': 'LT',
  '442': 'LU',
  '450': 'MG',
  '454': 'MW',
  '458': 'MY',
  '462': 'MV',
  '466': 'ML',
  '470': 'MT',
  '584': 'MH',
  '478': 'MR',
  '480': 'MU',
  '484': 'MX',
  '583': 'FM',
  '498': 'MD',
  '492': 'MC',
  '496': 'MN',
  '499': 'ME',
  '504': 'MA',
  '508': 'MZ',
  '104': 'MM',
  '516': 'NA',
  '520': 'NR',
  '524': 'NP',
  '528': 'NL',
  '554': 'NZ',
  '558': 'NI',
  '562': 'NE',
  '566': 'NG',
  '807': 'MK',
  '578': 'NO',
  '512': 'OM',
  '586': 'PK',
  '585': 'PW',
  '275': 'PS',
  '591': 'PA',
  '598': 'PG',
  '600': 'PY',
  '604': 'PE',
  '608': 'PH',
  '616': 'PL',
  '620': 'PT',
  '634': 'QA',
  '642': 'RO',
  '643': 'RU',
  '646': 'RW',
  '659': 'KN',
  '662': 'LC',
  '670': 'VC',
  '882': 'WS',
  '674': 'SM',
  '678': 'ST',
  '682': 'SA',
  '686': 'SN',
  '688': 'RS',
  '690': 'SC',
  '694': 'SL',
  '702': 'SG',
  '703': 'SK',
  '705': 'SI',
  '090': 'SB',
  '706': 'SO',
  '710': 'ZA',
  '728': 'SS',
  '724': 'ES',
  '144': 'LK',
  '729': 'SD',
  '740': 'SR',
  '752': 'SE',
  '756': 'CH',
  '760': 'SY',
  '158': 'TW',
  '762': 'TJ',
  '834': 'TZ',
  '764': 'TH',
  '626': 'TL',
  '768': 'TG',
  '776': 'TO',
  '780': 'TT',
  '788': 'TN',
  '792': 'TR',
  '795': 'TM',
  '798': 'TV',
  '800': 'UG',
  '804': 'UA',
  '784': 'AE',
  '826': 'GB',
  '840': 'US',
  '858': 'UY',
  '860': 'UZ',
  '548': 'VU',
  '336': 'VA',
  '862': 'VE',
  '704': 'VN',
  '887': 'YE',
  '894': 'ZM',
  '716': 'ZW',
  '304': 'GL',
  '238': 'FK',
  '292': 'GI',
  '540': 'NC',
  '258': 'PF',
  '016': 'AS',
  '316': 'GU',
  '580': 'MP',
  '850': 'VI',
  '630': 'PR',
  '832': 'JE',
  '833': 'IM',
  '831': 'GG',
  '010': 'AQ',
  '732': 'EH',
};

/** Kosovo often lacks a numeric id in Natural Earth dumps. */
const NAME_TO_A2 = {
  Kosovo: 'XK',
  'N. Cyprus': null,
  'Somaliland': null,
  'W. Sahara': 'EH',
  'Fr. S. Antarctic Lands': null,
  'S. Geo. and the Is.': 'GS',
  'Heard I. and McDonald Is.': null,
  'Br. Indian Ocean Ter.': 'IO',
  'Åland': null,
  'Eq. Guinea': 'GQ',
  'Dem. Rep. Congo': 'CD',
  Congo: 'CG',
  "Côte d'Ivoire": 'CI',
  'Dominican Rep.': 'DO',
  'Central African Rep.': 'CF',
  'Bosnia and Herz.': 'BA',
  'Solomon Is.': 'SB',
  'Czech Rep.': 'CZ',
  Swaziland: 'SZ',
  Macedonia: 'MK',
  'Timor-Leste': 'TL',
  'São Tomé and Principe': 'ST',
  'Antigua and Barb.': 'AG',
  'St. Vin. and Gren.': 'VC',
  'St. Kitts and Nevis': 'KN',
  'United States of America': 'US',
  'United Kingdom': 'GB',
  'Russian Federation': 'RU',
  'South Korea': 'KR',
  'North Korea': 'KP',
  'Palestine': 'PS',
  'Taiwan': 'TW',
  'Vatican': 'VA',
  'eSwatini': 'SZ',
};

const EARTH_RADIUS_KM = 6371;

function haversineKm(lon1, lat1, lon2, lat2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function ringPoints(coords, step = 1) {
  const out = [];
  for (let i = 0; i < coords.length; i += step) {
    const c = coords[i];
    if (c) out.push([c[0], c[1]]);
  }
  return out;
}

function geometryPoints(geom, step) {
  const pts = [];
  if (!geom) return pts;
  if (geom.type === 'Polygon') {
    for (const ring of geom.coordinates) pts.push(...ringPoints(ring, step));
  } else if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates) {
      for (const ring of poly) pts.push(...ringPoints(ring, step));
    }
  }
  return pts;
}

/** Evenly keep at most `max` points for O(n²) border distance. */
function downsample(pts, max = 36) {
  if (pts.length <= max) return pts;
  const out = [];
  const step = (pts.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) {
    out.push(pts[Math.round(i * step)]);
  }
  return out;
}

function bboxOf(pts) {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of pts) {
    if (lon < minLon) minLon = lon;
    if (lat < minLat) minLat = lat;
    if (lon > maxLon) maxLon = lon;
    if (lat > maxLat) maxLat = lat;
  }
  return [minLon, minLat, maxLon, maxLat];
}

/** Lower-bound km between two lon/lat boxes (0 if they overlap). */
function bboxMinKm(a, b) {
  const [a0, a1, a2, a3] = a;
  const [b0, b1, b2, b3] = b;
  const dx = a2 < b0 ? b0 - a2 : b2 < a0 ? a0 - b2 : 0;
  const dy = a3 < b1 ? b1 - a3 : b3 < a1 ? a1 - b3 : 0;
  if (dx === 0 && dy === 0) return 0;
  // Approximate degrees→km at mid-latitude.
  const midLat = ((a1 + a3 + b1 + b3) / 4) * (Math.PI / 180);
  const kmX = dx * 111.32 * Math.cos(midLat);
  const kmY = dy * 110.57;
  return Math.hypot(kmX, kmY);
}

function centroidOf(points) {
  if (points.length === 0) return [0, 0];
  let x = 0;
  let y = 0;
  for (const [lon, lat] of points) {
    x += lon;
    y += lat;
  }
  return [x / points.length, y / points.length];
}

function pairKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function ensureWritable(path) {
  if (existsSync(path) && !FORCE) {
    console.error(`Refusing to overwrite ${path} (pass --force to rebuild v1)`);
    process.exit(1);
  }
}

const meta = JSON.parse(readFileSync(join(__dirname, 'country-meta.json'), 'utf8'));
const topo = JSON.parse(readFileSync(join(__dirname, '_countries-50m.json'), 'utf8'));
const collection = feature(topo, topo.objects.countries);

const byId = new Map();
for (const f of collection.features) {
  const numeric = f.id != null ? String(f.id).padStart(3, '0') : null;
  let a2 = numeric ? ISO_NUMERIC_TO_A2[numeric] : null;
  if (!a2) a2 = NAME_TO_A2[f.properties?.name] ?? null;
  if (!a2 || meta.excludeIds.includes(a2)) continue;
  if (byId.has(a2)) continue;

  const pts = geometryPoints(f.geometry, 1);
  const sample = downsample(pts, 36);
  const [lon, lat] = centroidOf(sample.length ? sample : pts);
  const name = meta.nameOverrides[a2] ?? f.properties?.name ?? a2;
  const continent = meta.continents[a2];
  if (!continent) {
    console.warn(`Skipping ${a2} (${name}): no continent mapping`);
    continue;
  }
  const territoryOf = meta.territories[a2] ?? null;
  const answerEligible = !territoryOf && a2 !== 'EH';
  byId.set(a2, {
    id: a2,
    name,
    aliases: meta.aliases[a2] ?? [],
    continent,
    centroid: [Number(lon.toFixed(4)), Number(lat.toFixed(4))],
    answerEligible,
    territoryOf,
    sample,
  });
}

// Ensure documented extras exist even if geometry matching failed.
for (const extra of meta.extras) {
  if (byId.has(extra)) continue;
  console.warn(`Extra ${extra} missing from geometry; skipping`);
}

const countries = [...byId.values()]
  .map(({ sample: _s, ...rest }) => rest)
  .sort((a, b) => a.id.localeCompare(b.id));

const answerIds = countries.filter((c) => c.answerEligible).map((c) => c.id);
if (answerIds.length < 180) {
  console.error(`Too few answer-eligible countries: ${answerIds.length}`);
  process.exit(1);
}

console.log(`Countries: ${countries.length} total, ${answerIds.length} answers`);

// Distance matrix for answer-eligible pairs (and any guessable territory pairs used in play).
const guessable = countries.map((c) => c.id);
const samples = new Map(
  [...byId.entries()].map(([id, row]) => [id, row.sample ?? [row.centroid]]),
);
const boxes = new Map(
  [...samples.entries()].map(([id, pts]) => [id, bboxOf(pts.length ? pts : [[0, 0]])]),
);

const distances = {};
let pairs = 0;
const t0 = Date.now();
for (let i = 0; i < guessable.length; i++) {
  const a = guessable[i];
  const ptsA = samples.get(a) ?? [];
  const boxA = boxes.get(a);
  for (let j = i + 1; j < guessable.length; j++) {
    const b = guessable[j];
    const ptsB = samples.get(b) ?? [];
    const boxB = boxes.get(b);
    let min = Infinity;
    const floor = bboxMinKm(boxA, boxB);
    const ADJACENT_KM = 50;
    if (floor >= ADJACENT_KM) {
      // Still need a real min; start from bbox floor then refine.
      min = floor;
    }
    for (const [lon1, lat1] of ptsA) {
      for (const [lon2, lat2] of ptsB) {
        const d = haversineKm(lon1, lat1, lon2, lat2);
        if (d < min) min = d;
        if (min < ADJACENT_KM) {
          min = 0;
          break;
        }
      }
      if (min === 0) break;
    }
    if (!Number.isFinite(min)) {
      const ca = byId.get(a).centroid;
      const cb = byId.get(b).centroid;
      min = haversineKm(ca[0], ca[1], cb[0], cb[1]);
    }
    distances[pairKey(a, b)] = Math.round(min);
    pairs++;
  }
  if ((i + 1) % 40 === 0) {
    console.log(`  distances ${i + 1}/${guessable.length} (${Date.now() - t0}ms)`);
  }
}
console.log(`Distance pairs: ${pairs} in ${Date.now() - t0}ms`);

// Rekey TopoJSON geometries to alpha-2 for the web globe.
const displayTopo = structuredClone(topo);
for (const geom of displayTopo.objects.countries.geometries) {
  const numeric = geom.id != null ? String(geom.id).padStart(3, '0') : null;
  let a2 = numeric ? ISO_NUMERIC_TO_A2[numeric] : null;
  if (!a2) a2 = NAME_TO_A2[geom.properties?.name] ?? null;
  if (!a2 || !byId.has(a2)) {
    geom.properties = { ...(geom.properties ?? {}), encoreId: null };
    continue;
  }
  const row = byId.get(a2);
  geom.id = a2;
  geom.properties = {
    name: row.name,
    encoreId: a2,
    continent: row.continent,
    territoryOf: row.territoryOf,
  };
}

ensureWritable(OUT_COUNTRIES);
ensureWritable(OUT_DISTANCES);
ensureWritable(OUT_TOPO);
mkdirSync(dirname(OUT_COUNTRIES), { recursive: true });
mkdirSync(dirname(OUT_TOPO), { recursive: true });

const countriesPayload = {
  version: 1,
  source: meta.source,
  generated: 'build-atlas-data.mjs',
  countries,
};
const distancesPayload = {
  version: 1,
  unit: 'km',
  method: 'min-sampled-border-haversine; <50km treated as 0 (land-adjacent)',
  pairs: distances,
};

writeFileSync(OUT_COUNTRIES, `${JSON.stringify(countriesPayload)}\n`);
writeFileSync(OUT_DISTANCES, `${JSON.stringify(distancesPayload)}\n`);
writeFileSync(OUT_TOPO, `${JSON.stringify(displayTopo)}\n`);

// Keep a copy of the raw 50m next to scripts for rebuilds (already present).
copyFileSync(join(__dirname, '_countries-50m.json'), join(__dirname, '_countries-50m.json'));

console.log(`Wrote ${OUT_COUNTRIES}`);
console.log(`Wrote ${OUT_DISTANCES}`);
console.log(`Wrote ${OUT_TOPO}`);
