// Input is Natural Earth 5.1.1 after mapshaper simplification (see Phase 9 review).
import { readFileSync, writeFileSync } from "node:fs";
import { mergeArcs } from "topojson-client";
import process from "node:process";
import codes from "../../src/data/geography/country-codes.json" with { type: "json" };
const topo = JSON.parse(readFileSync(process.argv[2]));
const [layer] = Object.values(topo.objects);
// Match the four FluNet reporting nations instead of local UK districts.
const uk = layer.geometries.filter((s) => s.properties.adm0_a3 === "GBR");
layer.geometries = layer.geometries.filter(
  (s) => s.properties.adm0_a3 !== "GBR",
);
for (const nation of ["ENG", "WLS", "SCT", "NIR"]) {
  const group = uk.filter((s) => s.properties.gu_a3 === nation);
  const code = "GB-" + nation;
  layer.geometries.push({
    ...mergeArcs(topo, group),
    properties: {
      adm0_a3: "GBR",
      adm1_code: code,
      iso_3166_2: code,
      name: group[0].properties.geonunit,
    },
  });
}
const groups = new Map();
const aliases = { PSX: "PSE", SDS: "SSD", SOL: "SLB", SAH: "ESH", KOS: "XKX" };
const allowed = new Set([...Object.values(codes), "XKX"]);
for (const shape of layer.geometries) {
  const p = shape.properties;
  const code = aliases[p.adm0_a3] ?? p.adm0_a3;
  if (!allowed.has(code) || ["USA", "CAN", "MEX", "ATA"].includes(code))
    continue;
  // Overseas territories already have independent country outlines.
  if (
    ["FRA-2000", "FRA-1442", "FRA-4603", "FRA-4601", "FRA-4602"].includes(
      p.adm1_code,
    )
  )
    continue;
  const name =
    { "IT-GE": "Genoa", "VE-X": "La Guaira" }[p.iso_3166_2] ||
    p.name_en ||
    p.name;
  if (!name) continue;
  if (!groups.has(code)) groups.set(code, []);
  const id = p.adm1_code;
  shape.id = id;
  shape.properties = {
    name,
    adm0_a3: code,
    iso_3166_2: p.iso_3166_2,
    worldRegion: true,
  };
  groups.get(code).push(shape);
}
const shapes = [...groups.values()].filter((group) => group.length > 1).flat();
if (new Set(shapes.map((s) => s.id)).size !== shapes.length)
  throw Error("Duplicate boundary code");
const indices = new Map();
function remap(a) {
  if (Array.isArray(a)) return a.map(remap);
  const index = a < 0 ? ~a : a;
  if (!indices.has(index)) indices.set(index, indices.size);
  return a < 0 ? ~indices.get(index) : indices.get(index);
}
for (const shape of shapes) shape.arcs = remap(shape.arcs);
topo.objects = { regions: { type: "GeometryCollection", geometries: shapes } };
topo.arcs = [...indices.keys()].map((i) => topo.arcs[i]);
writeFileSync(
  "src/data/geography/world-regions.json",
  JSON.stringify(topo) + "\n",
);
console.log(
  shapes.length,
  new Set(shapes.map((s) => s.properties.adm0_a3)).size,
);
