// Downloads the Village of Vernon boundary, roads, features, and county GIS zones
// and saves the raw responses to raw/.
// Run:  node tools/fetch-osm.mjs     (only needed when you want fresh map data)
import { writeFileSync, mkdirSync } from "node:fs";

const ENDPOINT = "https://overpass-api.de/api/interpreter";
const HEADERS = {
  "Content-Type": "application/x-www-form-urlencoded",
  "User-Agent": "VernonStreetTrainer/1.0 (street map trainer)",
  Accept: "application/json",
};

async function overpass(query) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: HEADERS,
    body: "data=" + encodeURIComponent(query),
  });
  if (!res.ok) throw new Error(`Overpass HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

mkdirSync("raw", { recursive: true });

// Village of Vernon official municipal boundary from Waukesha County GIS (matches VEF01-VEF04 parcel fabric).
const MUNI_URL = "https://gis.waukeshacounty.gov/host/rest/services/Basemap_Reference_Service/MapServer/0/query";
const muniParams = new URLSearchParams({
  where: "Dispatch_Muni_Code='VERN_V'",
  outFields: "MUNINAME,Dispatch_Muni_Code",
  returnGeometry: "true",
  outSR: "4326",
  f: "json",
});
console.log("Fetching village boundary from Waukesha County GIS...");
const boundary = await (await fetch(MUNI_URL + "?" + muniParams, { headers: { "User-Agent": HEADERS["User-Agent"] } })).json();
writeFileSync("raw/boundary.json", JSON.stringify(boundary));
const allPts = boundary.features.flatMap((f) => f.geometry.rings.flat());
const minLat = Math.min(...allPts.map((p) => p[1])), maxLat = Math.max(...allPts.map((p) => p[1]));
const minLon = Math.min(...allPts.map((p) => p[0])), maxLon = Math.max(...allPts.map((p) => p[0]));
console.log("  rings:", boundary.features.reduce((s, f) => s + f.geometry.rings.length, 0));

const roadsQ = `[out:json][timeout:180];
rel["boundary"="administrative"]["admin_level"="8"]["name"="Village of Vernon"](42.80,-88.40,42.98,-88.10);
map_to_area->.muni;
way(area.muni)["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]["name"];
out geom tags;`;

console.log("Fetching roads...");
const roads = await overpass(roadsQ);
writeFileSync("raw/roads.json", JSON.stringify(roads));
console.log("  ways:", roads.elements.length);

// Unlabeled background features: water, parks, railroads (bbox around the village + margin).
const [s, w, n, e] = [minLat - 0.02, minLon - 0.03, maxLat + 0.02, maxLon + 0.03];
const bb = `(${s},${w},${n},${e})`;

const featuresQ = `[out:json][timeout:180];
(
  way["natural"="water"]${bb};
  rel["natural"="water"]${bb};
  way["waterway"~"^(river|stream|canal)$"]${bb};
  way["leisure"~"^(park|golf_course|nature_reserve)$"]${bb};
  rel["leisure"~"^(park|golf_course|nature_reserve)$"]${bb};
  way["landuse"~"^(cemetery|recreation_ground)$"]${bb};
  way["railway"="rail"]["service"!~"."]${bb};
);
out geom tags;`;

// Full drivable road network around the village - named or not, inside or outside -
// so highways, bypasses and ramps are drawn complete. (Quiz questions still use roadsQ.)
const networkQ = `[out:json][timeout:180];
way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]${bb};
out geom tags;`;

console.log("Fetching full road network around the village...");
const network = await overpass(networkQ);
writeFileSync("raw/network.json", JSON.stringify(network));
console.log("  ways:", network.elements.length);

console.log("Fetching water / parks / railroads...");
const features = await overpass(featuresQ);
writeFileSync("raw/features.json", JSON.stringify(features));
console.log("  features:", features.elements.length);

// Village of Vernon district zones (VEF01-VEF04) from Waukesha County GIS.
const ZONES_URL = "https://gis.waukeshacounty.gov/host/rest/services/Districts/MapServer/4/query";
const zoneParams = new URLSearchParams({
  where: "zone_name LIKE 'VEF%'",
  outFields: "zone_name,esz_number,dsplayname",
  returnGeometry: "true",
  outSR: "4326",
  f: "json",
});
console.log("Fetching Vernon district zones...");
const zones = await (await fetch(ZONES_URL + "?" + zoneParams, { headers: { "User-Agent": HEADERS["User-Agent"] } })).json();
writeFileSync("raw/zones.json", JSON.stringify(zones));
console.log("  zone pieces:", zones.features.length);

// Supplemental Village of Vernon streets missing from OpenStreetMap, from Waukesha County NG911 Centerlines.
const COUNTY_ROADS_URL = "https://gis.waukeshacounty.gov/host/rest/services/NG911_Features/FeatureServer/5/query";
const MISSING_OSM = [
  "CARDINAL LN", "CARDINAL CT", "VAN BUREN DR", "CASTLE RD", "GUTHRIE SCHOOL RD",
  "RIVERVIEW LN", "RIVERSIDE ST", "WALTER WAY", "LAKE DR", "SHERMAN CT",
];
const crParams = new URLSearchParams({
  where: `fullname IN (${MISSING_OSM.map((n) => `'${n}'`).join(",")})`,
  geometry: "-88.308,42.841,-88.187,42.931",
  geometryType: "esriGeometryEnvelope",
  inSR: "4326",
  spatialRel: "esriSpatialRelIntersects",
  outFields: "OBJECTID,fullname,fullstnm",
  returnGeometry: "true",
  outSR: "4326",
  f: "json",
});
console.log("Fetching supplemental county road centerlines...");
const crJson = await (await fetch(COUNTY_ROADS_URL, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": HEADERS["User-Agent"] },
  body: crParams,
})).json();
const countyRoads = (crJson.features || [])
  .filter((f) => f.geometry && f.geometry.paths)
  .map((f) => ({
    id: f.attributes.OBJECTID,
    fullname: (f.attributes.fullname || "").trim(),
    fullstnm: (f.attributes.fullstnm || f.attributes.fullname || "").trim(),
    paths: f.geometry.paths,
  }));
writeFileSync("raw/county-roads.json", JSON.stringify(countyRoads));
console.log("  county road pieces:", countyRoads.length);

console.log("Done. Now run: node tools/build-data.mjs");
