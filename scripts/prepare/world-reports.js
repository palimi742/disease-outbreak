import { hhsPathogens } from "../../src/lib/surveillance/nationalCatalog.js";
import { hhsRegions } from "../../src/lib/hhsRegions.js";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { csvParse, csvParseRows } from "d3";
import { regions } from "../../src/lib/globeAreas.js";
import world from "../../src/data/geography/world-regions.json" with { type: "json" };

function read(name, hash) {
  const bytes = readFileSync(
    new URL("../../data/raw/national/downloads/" + name, import.meta.url),
  );
  if (createHash("sha256").update(bytes).digest("hex") !== hash)
    throw Error("Unreviewed report: " + name);
  return bytes.toString();
}
const shapes = world.objects.regions.geometries;
const known = new Set([...regions, ...shapes, ...hhsRegions].map((s) => s.id));
function resolve(code) {
  if (
    known.has(code) ||
    [
      "CAN",
      "USA",
      "MEX",
      "ZAF",
      "KOR",
      "HKG",
      "CIV",
      "GHA",
      "BFA",
      "SSD",
    ].includes(code)
  )
    return code;
  const matches = shapes.filter((s) => s.properties.iso_3166_2 === code);
  if (matches.length !== 1) throw Error("Ambiguous region " + code);
  return matches[0].id;
}
function reconcile(rows, total) {
  if (Object.values(rows).reduce((sum, n) => sum + n, 0) !== total)
    throw Error("Unexpected regional total");
  return rows;
}
function ratioParts(n, d) {
  return {
    numerator: { value: n, unit: "positive_specimens" },
    denominator: { value: d, unit: "tested_specimens" },
  };
}
function canadianRespiratory(add) {
  const ca = JSON.parse(
    read(
      "phac-w49.json",
      "1dbfae9bf9503a4c36be1ad446b863ce8ef3892aa29798942c9d079c5be2fce8",
    ),
  );
  const totals = [39362, 606, 224, 110, 324];
  for (const [index, total] of totals.entries())
    reconcile(
      Object.fromEntries(
        Object.entries(ca).map(([code, row]) => [code, row[index] ?? 0]),
      ),
      total,
    );
  const url =
    "https://health-infobase.canada.ca/respiratory-virus-surveillance/explore.html";
  for (const [code, [tests, n, adv, hmpv, hcov]] of Object.entries(ca)) {
    const report = (id, value, definition, components = null) =>
      add(
        id,
        { ["CA-" + code]: value },
        "2026-12-06",
        "2026-12-12",
        "PHAC FluWatch+",
        url,
        definition,
        components,
      );
    if (!(tests > 0 && n >= 0 && n <= tests))
      throw Error("Invalid PHAC result");
    report(
      "rsv",
      (100 * n) / tests,
      "Week 49 RSV positivity. " + n + " detections among " + tests + " tests.",
      ratioParts(n, tests),
    );
    for (const [id, value] of Object.entries({
      adenovirus: adv,
      metapneumovirus: hmpv,
      human_coronavirus: hcov,
    })) {
      if (value !== null)
        report(
          id,
          value,
          "PHAC laboratory detections for week 49. The national WHO report may use a different week or testing setting.",
        );
    }
  }
}
// Regional HMPV and RV/EV have blank subtypes. Other viruses
// also have subtype-specific rows which must never enter the total.
export function nrevssRegions(weekly, virus, national) {
  const rows = weekly.filter(
    (r) =>
      r.Pathogen === virus &&
      r.Level.startsWith("Region ") &&
      r.Subtype ===
        (virus === "HMPV" || virus === "RV/EV" ? "" : "Combined Type"),
  );
  if (rows.length !== hhsRegions.length)
    throw Error("Expected ten NREVSS regions");
  const counts = {};
  for (const [index, area] of hhsRegions.entries()) {
    const matches = rows.filter((r) => r.Level === "Region " + (index + 1));
    if (matches.length !== 1) throw Error("Missing or duplicate NREVSS region");
    const { Tests, Detections, State } = matches[0];
    if (
      State !== "" ||
      !/^\d+$/.test(Tests) ||
      !/^\d+$/.test(Detections) ||
      !Number.isSafeInteger(+Tests) ||
      +Tests <= 0 ||
      +Detections > +Tests
    )
      throw Error("Invalid regional NREVSS counts");
    counts[area.id] = Number(Detections);
  }
  return reconcile(counts, national);
}

function usReports(add) {
  const csv = read(
    "nndss-2026-w51.csv",
    "731bc04858dbe00e551da6a85955e52a52277b3bf33b853cda389320123fdbe9",
  );
  const states = regions.filter((r) => r.id.startsWith("US-"));
  for (const [label, id] of Object.entries({
    Mpox: "mpox",
    Cholera: "cholera",
    Rubella: "rubella",
    "Yellow fever": "yellow_fever",
  })) {
    const counts = new Map();
    for (const [area, year, week, disease, , , , , value, flag] of csvParseRows(
      csv,
    )) {
      if (disease !== label) continue;
      if (year !== "2026" || week !== "51" || counts.has(area))
        throw Error("Invalid CDC period or area");
      if (flag === "N") continue;
      if (flag !== "-" && (flag || !value)) throw Error("Unknown CDC flag");
      counts.set(area, flag === "-" ? 0 : Number(value.replaceAll(",", "")));
    }
    const rows = {};
    for (const { id: code, properties } of states) {
      if (!counts.has(properties.name)) continue;
      rows[code] =
        counts.get(properties.name) +
        (code === "US-NY" ? counts.get("New York City") : 0);
    }
    const USA = counts.get("U.S. Residents");
    reconcile(rows, USA);
    add(
      id,
      { USA, ...rows },
      "2026-01-04",
      "2026-12-19",
      "CDC NNDSS",
      "https://data.cdc.gov/NNDSS/NNDSS-Weekly-Data/x9gk-5huc",
      "Provisional " +
        label.toLowerCase() +
        " notifications among US residents, MMWR weeks 1–51. Zero means no cases reported to CDC. New York includes New York City.",
    );
  }
  const respiratory = csvParse(
    read(
      "nrevss-20261230.csv",
      "861f76ee815c795d9ce3829a798019294f904cd7680f95b87e2bf19e22c94d61",
    ),
  ).filter((r) => r.Mmwrweek_end === "2026 Dec 12 12:00:00 AM");
  const url = "https://data.cdc.gov/d/rgnm-fkqb";
  for (const [virus, id] of Object.entries({
    Adenovirus: "adenovirus",
    ...hhsPathogens,
    RSV: "rsv",
  })) {
    const matches = respiratory.filter(
      (r) =>
        r.Level === "National" &&
        r.Subtype === "Combined Type" &&
        r.Pathogen === virus,
    );
    if (matches.length !== 1) throw Error("Expected one national NREVSS row");
    const { Tests, Detections } = matches[0];
    if (
      !Tests ||
      !Detections ||
      Number(Tests) <= 0 ||
      Number(Detections) > Number(Tests)
    )
      throw Error("Invalid test counts");
    const combined = virus === "RV/EV";
    const prefix = combined
      ? "Combined rhinovirus/enterovirus detections. The viruses cannot be separated. "
      : "";
    const metricId = combined ? "rv_ev_weekly_detections" : undefined;
    if (Object.hasOwn(hhsPathogens, virus)) {
      add(
        id,
        nrevssRegions(respiratory, virus, Number(Detections)),
        "2026-12-06",
        "2026-12-12",
        "CDC NREVSS",
        url,
        prefix +
          "Weekly laboratory detections across the entire HHS reporting region. State counts are unavailable. Outlines show the 50 states and DC only. Participating laboratories may include territories.",
        null,
        metricId,
      );
    }
    const ratio = id === "rsv";
    add(
      id,
      {
        USA: ratio
          ? (100 * Number(Detections)) / Number(Tests)
          : Number(Detections),
      },
      "2026-12-06",
      "2026-12-12",
      "CDC NREVSS",
      url,
      prefix +
        (ratio
          ? "Weekly US test positivity. "
          : "Weekly US laboratory detections. ") +
        Detections +
        " detections among " +
        Tests +
        " tests. Participating labs and testing volumes vary.",
      ratio ? ratioParts(Number(Detections), Number(Tests)) : null,
      metricId,
    );
  }
  for (const r of respiratory) {
    if (
      r.Level !== "State" ||
      r.Pathogen !== "RSV" ||
      r.Percent_Pos_3wma === "."
    )
      continue;
    if (!r.Percent_Pos_3wma || Number(r.Percent_Pos_3wma) > 100)
      throw Error("Invalid RSV percentage");
    add(
      "rsv",
      { ["US-" + r.State]: Number(r.Percent_Pos_3wma) },
      "2026-11-29",
      "2026-12-19",
      "CDC NREVSS",
      url,
      "Three-week average RSV test positivity centered on the week ending Dec 12. National percentages cover one week.",
    );
  }
}

function internationalReports(add) {
  const reports = JSON.parse(
    read(
      "international-20270101.json",
      "1c04747cede41226775ac9eeb61857dae9aeacc32d98ad2e9b690835aa4bc6c6",
    ),
  );
  for (const [code, [end, value]] of Object.entries(reports.don637)) {
    add(
      "yellow_fever",
      { [code]: value },
      "2026-01-01",
      end,
      "WHO Disease Outbreak News",
      "https://www.who.int/emergencies/disease-outbreak-news/item/2026-DON637",
      "Laboratory-confirmed human yellow fever cases through the country-specific cutoff. WHO African Region report published December 18, 2026.",
    );
  }
  for (const [id, value] of Object.entries(reports.hongKongJanNov)) {
    add(
      id,
      { HKG: value },
      "2026-01-01",
      "2026-11-30",
      "Hong Kong Department of Health",
      "https://www.chp.gov.hk/en/statistics/data/10/26/43/7120.html?f=13",
      "Hong Kong notifications for January through November. Figures as of December 10 are provisional. " +
        (id === "cholera"
          ? "Cholera only, excluding other acute watery diarrhoea."
          : id === "rubella"
            ? "Excludes congenital rubella syndrome."
            : ""),
      null,
      id + "_notifications",
    );
  }
  const url = "https://www.kdca.go.kr/bbs/gyeongbuk/178/307818/download.do";
  for (const [id, value] of Object.entries(reports.kdcaWeek24Notifications)) {
    add(
      id,
      { KOR: value },
      "2026-06-07",
      "2026-06-13",
      "KDCA PHWR",
      url,
      "South Korea week 24 notifications under disease-specific reporting rules, including suspected cases where reportable. " +
        (id === "cholera" ? "Cholera only." : ""),
      null,
      id + "_notifications",
    );
  }
  for (const [id, value] of Object.entries(reports.kdcaWeek24Percent)) {
    add(
      id,
      { KOR: value },
      "2026-06-07",
      "2026-06-13",
      "KDCA PHWR",
      url,
      "South Korea sentinel laboratory detection percentage, week 24. Provisional national network result. SARS-CoV-2 is a separate column. No count or denominator inferred.",
      null,
      "sentinel_detection_percent",
    );
  }
}
export function addWorldReports(files, ukReports) {
  function add(
    id,
    rows,
    start,
    end,
    publisher,
    landingUrl,
    definition,
    components = null,
    metricId,
  ) {
    const map = files[id + ".json"],
      details = files[id + "-details.json"];
    if (!map.localOnly || !details.localOnly)
      throw Error("Private preview required");
    map.period = null;
    for (const [key, value] of Object.entries(rows)) {
      const code = resolve(key);
      const suppressed =
        id === "mpox" &&
        publisher === "Public Health Agency of Canada" &&
        value === null;
      if (
        !suppressed &&
        (!Number.isFinite(value) ||
          value < 0 ||
          (metricId === "sentinel_detection_percent"
            ? value > 100
            : id !== "rsv" && !Number.isSafeInteger(value)))
      )
        throw Error("Invalid measurement");
      const previous = details.observations[code];
      if (previous) {
        if (!(
          id === "mpox" &&
          code === "USA" &&
          previous.period.start === "2026-06-01"
        ))
          throw Error("Duplicate report " + code);
        map.observations = map.observations.filter(([k]) => k !== code);
      }
      const row = {
        detailId: code,
        ...(metricId ? { metricId } : {}),
        period: { start, end },
        value,
        status: suppressed ? "suppressed" : "reported",
        definition,
      };
      map.observations.push([code, row]);
      details.observations[code] = {
        ...row,
        ...(components ? { components } : {}),
        source: { publisher, landingUrl },
        ...(previous ? { previous } : {}),
      };
    }
  }
  internationalReports(add);
  usReports(add);
  canadianRespiratory(add);
  for (const r of ukReports) {
    add(
      "rsv",
      { [r.code]: r.value },
      r.period.start,
      r.period.end,
      "WHO FluNet",
      "https://www.who.int/tools/flunet",
      "Weekly RSV test positivity in " + r.name + ". No UK total is inferred.",
    );
    files["rsv-details.json"].observations[r.code].components = r.components;
    files["rsv.json"].observations.at(-1)[1].sourceDetails = r.sourceDetails;
  }
  // DGE bulletin 49, table 3.3, cumulative 2026 B04 columns.
  const w = JSON.parse(
    read(
      "world-20261230.json",
      "4626157d5205b20800129ae64a42039e43b538d7a7ddc286ec9ce1261999696a",
    ),
  );
  const mexico = reconcile(w.mexico, 142);
  add(
    "mpox",
    { MEX: 142, ...mexico },
    "2026-01-04",
    "2026-12-12",
    "SINAVE / DGE",
    "https://www.gob.mx/cms/uploads/attachment/file/1122083/sem49.pdf#page=9",
    "Preliminary confirmed mpox cases in epidemiological weeks 1–49. Only states with numeric cumulative reports are shown.",
  );
  const ca = csvParse(
    read(
      "phac-mpox-2026-12-30.csv",
      "850fa6961025ed6848a5c45130ae1fd430333e7b2df0ca1092a8d49f2ae4a8d6",
    ),
  );
  const canada = {};
  for (const r of ca.filter((r) => r.Year === "2026")) {
    const code =
      r.PT === "Canada"
        ? "CAN"
        : regions.find(
            (a) =>
              a.id.startsWith("CA-") &&
              a.properties.name === (r.PT === "Quebec" ? "Québec" : r.PT),
          )?.id;
    if (!code || Object.hasOwn(canada, code))
      throw Error("Unexpected PHAC location");
    if (r.cases === "suppr.") {
      canada[code] = null;
      continue;
    }
    if (!/^\d+$/.test(r.cases)) throw Error("Invalid PHAC count");
    canada[code] = Number(r.cases);
  }
  add(
    "mpox",
    canada,
    "2026-01-01",
    "2026-12-22",
    "Public Health Agency of Canada",
    "https://health-infobase.canada.ca/mpox/",
    "Confirmed or probable mpox reported for 2026. End date is the PHAC update date. Yukon is suppressed.",
  );
  add(
    "mpox",
    w.southAfrica,
    "2026-01-01",
    "2026-09-17",
    "South African Department of Health",
    "https://www.gov.za/news/media-statements/health-calls-public-vigilance-mpox-cases-rise-sa-18-sep-2026",
    "South Africa reported 18 confirmed and one probable case. Provincial totals combine both classifications.",
  );
  add(
    "mpox",
    w.australia,
    "2026-01-01",
    "2026-11-30",
    "NSW Health",
    "https://www.health.nsw.gov.au/Infectious/mpox/Documents/mpox-surveillance-202611.pdf",
    "New South Wales mpox notifications by symptom onset, including cases acquired elsewhere.",
  );
  add(
    "yellow_fever",
    reconcile(w.yellow, 111),
    "2026-01-04",
    "2026-11-28",
    "PAHO",
    "https://www.paho.org/sites/default/files/2026/12/10diciembrealerta-fiebre-amarillaversioncrosscheckfinalesp0.pdf",
    "Confirmed human cases in weeks 1–47, by reported location or probable place of infection.",
  );
  add(
    "west_nile",
    reconcile(w.italy, 746),
    "2026-01-01",
    "2026-10-07",
    "Istituto Superiore di Sanità",
    "https://www.epicentro.iss.it/westNile/bollettino/Bollettino_WND_2026_11.pdf",
    "2026 season through October 7. Locally acquired human infections by province of exposure, including asymptomatic donors. National ECDC figures cover a later period.",
  );
  const japan = Object.fromEntries(
    shapes
      .filter((s) => s.properties.adm0_a3 === "JPN")
      .map((s) => [s.id, Number(w.japan.includes(s.properties.iso_3166_2))]),
  );
  add(
    "rubella",
    reconcile(japan, 5),
    "2025-12-29",
    "2026-12-06",
    "Japan Institute for Health Security",
    "https://id-info.jihs.go.jp/surveillance/idwr/diseases/rubella/graph/2026/rube26-49.pdf",
    "Provisional rubella diagnoses in weeks 1–49 of 2026. The WHO country figure covers one month.",
  );
  for (const id of Object.values(hhsPathogens))
    files[id + ".json"].regionalNote =
      "Zoom into the US for weekly HHS region totals. Mexico shows cumulative detections. Dates vary.";
  files["adenovirus.json"].regionalNote =
    "Zoom into Canada for weekly detections and Mexico for cumulative counts. Reporting periods vary.";
  for (const [id, note] of Object.entries({
    west_nile:
      "Zoom into the US, Canada or Italy for regional reports. Dates and case definitions vary.",
    mpox: "Zoom into the US, Canada, Mexico, South Africa or Australia. National reports mix June WHO counts and year-to-date notifications.",
    yellow_fever:
      "WHO African cutoffs vary. PAHO covers weeks 1–47 and CDC covers weeks 1–51.",
    rubella:
      "WHO monthly counts and US cumulative reports. Zoom into Japan or the US for cumulative regional data.",
    cholera:
      "WHO cholera and AWD reports plus US cholera notifications. Zoom into the US for state reports.",
    rhinovirus:
      "US and Mexican state results combine rhinovirus and enterovirus. WHO reports rhinovirus alone.",
    rsv: "Weekly positivity except US states (three-week averages). Mexican states show cumulative RSV detections.",
  }))
    files[id + ".json"].regionalNote = note;
}
