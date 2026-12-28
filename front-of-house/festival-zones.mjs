// Festival site zones (B3, CT-DEC-51, provisional). Pure: no DOM, no RNG, no state mutation.
//
// Three Split Acre objects on the standard 40×24 grid: camping zones, vendor rows and staff
// compounds. A booking opts in with booking.festival.zonesPolicy 1 (plus an optional vendorPlan);
// unmarked bookings never call this module, so older saves and the sims settle unchanged.
// Distances are Euclidean, tile centre to tile centre, in tiles.
import { FEST_ZONES, FEST_WEEKEND, OBJECT_TYPES } from './data.mjs';

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const ZONE_TYPES = Object.freeze(['camp-zone', 'vendor-row', 'staff-zone']);
export const VENDOR_PLANS = Object.freeze(Object.keys(FEST_ZONES.vendorPlans));

// Validate the optional zone markers on a Festival booking policy. Returns null when the booking
// has none, the markers when they are valid, and throws TypeError when they are not.
export function zonesTerms(raw) {
  if (!isObj(raw) || (raw.zonesPolicy === undefined && raw.vendorPlan === undefined)) return null;
  if (raw.zonesPolicy !== 1) throw new TypeError('Invalid site zone policy');
  const vendorPlan = raw.vendorPlan ?? FEST_ZONES.defaultVendorPlan;
  if (!VENDOR_PLANS.includes(vendorPlan)) throw new TypeError('Invalid vendor deal');
  return { zonesPolicy: 1, vendorPlan };
}

function centre(o) {
  const t = OBJECT_TYPES[o.type], odd = (o.rot || 0) % 2 === 1;
  return [o.x + (odd ? t.h : t.w) / 2, o.y + (odd ? t.w : t.h) / 2];
}
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// zoneSite(objects) → the layout facts every day uses: counts, capacities, staff coverage,
// the extra live-services crew and the daily setup cost. Objects are an accepted layout.
export function zoneSite(objects) {
  const list = Array.isArray(objects) ? objects.filter(o => isObj(o) && OBJECT_TYPES[o.type] && !OBJECT_TYPES[o.type].kit) : [];
  const of = type => list.filter(o => o.type === type);
  const camps = of('camp-zone'), vendors = of('vendor-row'), staff = of('staff-zone');
  const Z = FEST_ZONES, staffCentres = staff.map(centre);
  const stations = list.filter(o => Z.staff.stations.includes(o.type));
  const covers = o => staffCentres.some(c => distance(c, centre(o)) <= Z.staff.range);
  const covered = stations.filter(covers).length;
  const bars = list.filter(o => o.type === 'bar' || o.type === 'bar-tent').map(centre);
  const crewZones = staffCentres.filter(c => bars.some(b => distance(c, b) <= Z.staff.range)).length;
  const blocks = of('restroom-block').map(centre);
  return {
    camps: camps.length, vendors: vendors.length, staff: staff.length,
    campCapacity: camps.length * Z.camp.capacity,
    vendorCapacity: vendors.length * Z.vendor.serves,
    stations: stations.length, covered,
    staffCoverage: staff.length && stations.length ? covered / stations.length : 0,
    crew: Math.min(Z.staff.crewMax, crewZones),
    restroomNearVendors: vendors.some(v => blocks.some(b => distance(centre(v), b) <= Z.vendor.restroomRange)),
    setup: camps.length * Z.camp.setup + vendors.length * Z.vendor.setup + staff.length * Z.staff.setup,
  };
}

// The staff compound's percentage cuts: whole percentage points from coverage.
export function staffCuts(site) {
  const c = clamp(site?.staffCoverage || 0, 0, 1), S = FEST_ZONES.staff;
  return { overnight: Math.round(S.overnightCut * c), wear: Math.round(S.wearCut * c), satisfaction: Math.round(S.satisfaction * c) };
}

// zoneDay(site, { attendance, vendorPlan, weekend }) → one day's zone accounts and score.
// Camping pays only on weekend days; vendors and staff work on any Split Acre day.
export function zoneDay(site, { attendance = 0, vendorPlan = FEST_ZONES.defaultVendorPlan, weekend = false } = {}) {
  const Z = FEST_ZONES, att = Math.max(0, Math.round(Number.isFinite(attendance) ? attendance : 0));
  const plan = Z.vendorPlans[vendorPlan] ? vendorPlan : Z.defaultVendorPlan, p = Z.vendorPlans[plan];
  const campCovered = Math.min(att, site.campCapacity);
  const campShare = att > 0 ? Math.min(1, site.campCapacity / att) : 0;
  const served = site.vendors ? Math.min(att, site.vendorCapacity) : 0;
  const vendorCoverage = att > 0 ? served / att : 0;
  const quarters = Math.floor(vendorCoverage * 4 + 1e-9);
  let vendorSatisfaction = site.vendors ? Math.min(p.satisfactionMax, quarters * p.satisfactionStep) : 0;
  const halved = !!(site.vendors && p.needsRestroom && !site.restroomNearVendors);
  if (halved) vendorSatisfaction = Math.floor(vendorSatisfaction / 2);
  const cuts = staffCuts(site);
  const camping = weekend ? campCovered * Z.camp.perHead : 0;
  const vendors = site.vendors ? site.vendors * p.perRow + Math.round(p.perHead * served) : 0;
  return {
    attendance: att, vendorPlan: plan, weekend: !!weekend,
    campCovered, campShare, vendorServed: served, vendorCoverage, staffCoverage: site.staffCoverage,
    income: { camping, vendors }, incomeTotal: camping + vendors,
    satisfaction: { vendors: vendorSatisfaction, staff: site.staff ? cuts.satisfaction : 0, total: vendorSatisfaction + (site.staff ? cuts.satisfaction : 0) },
    curatedHalved: halved, setup: site.setup, crew: site.crew,
  };
}

// The site after a weekend day with zones: dayWear's numbers, then camping adds cleanliness
// wear and cuts the crowd's fatigue gain, and staff compounds cut cleanliness and stock wear.
export function zonedWear(carry, share, site, attendance) {
  const W = FEST_WEEKEND.wear, s = clamp(Number.isFinite(share) ? share : 0, 0, 1);
  const att = Math.max(0, Math.round(attendance || 0));
  const campShare = att > 0 ? Math.min(1, site.campCapacity / att) : 0;
  const cut = staffCuts(site).wear;
  const less = (n, pct) => n - Math.round(n * pct / 100);
  const clean = less(Math.round(W.cleanliness * s) + Math.round(FEST_ZONES.camp.cleanliness * campShare), cut);
  const stock = less(Math.round(W.stock * s), cut);
  const fatigue = less(W.fatigueBase + Math.round(W.fatigueCrowd * s), Math.round(FEST_ZONES.camp.fatigueCut * campShare));
  return {
    cleanliness: clamp(carry.cleanliness - clean, 0, 100),
    stock: clamp(carry.stock - stock, 0, 100),
    fatigue: clamp(carry.fatigue + fatigue, 0, 100),
  };
}

// The overnight crew price after the staff compound's cut.
export function zonedOvernightCost(cost, site) {
  return cost - Math.round(cost * staffCuts(site).overnight / 100);
}
