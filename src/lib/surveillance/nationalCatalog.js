// Registry metadata only. Availability comes from verified snapshot pairs.
export const hhsPathogens = {
  HCOV: "human_coronavirus",
  HMPV: "metapneumovirus",
  PIV: "parainfluenza",
  "RV/EV": "rhinovirus",
};
export const detectionFields = {
  adenovirus: "ADENO",
  bocavirus: "BOCA",
  human_coronavirus: "HUMAN_CORONA",
  metapneumovirus: "METAPNEUMO",
  parainfluenza: "PARAINFLUENZA",
  rhinovirus: "RHINO",
};
// Equal color intervals. Keep the scale stable when zooming into regions.
export const nationalTicks = {
  adenovirus: [0, 5, 40, 200, 1100],
  bocavirus: [0, 1, 3, 10, 30],
  rsv: [0, 1, 5, 15, 70],
  rubella: [0, 1, 5, 20, 75],
  cholera: [0, 10, 500, 10000, 150000],
  mpox: [0, 5, 50, 300, 2000],
  west_nile: [0, 5, 50, 500, 2100],
  yellow_fever: [0, 1, 5, 20, 65],
  rhinovirus: [0, 5, 40, 200, 1100],
  human_coronavirus: [0, 5, 50, 250, 1100],
  metapneumovirus: [0, 5, 30, 120, 550],
  parainfluenza: [0, 5, 40, 160, 800],
};
export const additionalDiseases = {
  adenovirus: ["Adenovirus", ["AdV"], 1100],
  bocavirus: ["Human bocavirus", ["HBoV"], 30],
  human_coronavirus: [
    "Other human coronaviruses",
    ["HCoV"],
    nationalTicks.human_coronavirus.at(-1),
  ],
  metapneumovirus: [
    "Human metapneumovirus",
    ["hMPV"],
    nationalTicks.metapneumovirus.at(-1),
  ],
  parainfluenza: [
    "Parainfluenza",
    ["HPIV"],
    nationalTicks.parainfluenza.at(-1),
  ],
  rhinovirus: ["Rhinovirus", ["HRV"], nationalTicks.rhinovirus.at(-1)],
  cholera: [
    "Cholera and acute watery diarrhoea",
    ["AWD", "acute watery diarrhea"],
    150000,
    "Reported cholera and AWD cases",
    "WHO reports include suspected, rapid-test positive and confirmed cases. Afghanistan and Myanmar report acute watery diarrhoea. Pakistan includes suspected cholera and AWD. Yemen covers only government-controlled areas from week 18. Definitions vary by country.",
    "29 countries in WHO Table 1, including AWD reports.",
  ],
  mpox: [
    "Mpox",
    ["monkeypox"],
    2000,
    "Reported mpox cases",
    "Confirmed cases from the June 2026 WHO summary of the five highest country totals. Domestic reports use different periods and definitions.",
    "Only the five highest reported country totals in the WHO table.",
  ],
  west_nile: [
    "West Nile virus",
    ["WNV", "West Nile fever"],
    2100,
    "Reported human West Nile cases",
    "ECDC surveillance of locally acquired human infections in the EU/EEA and reporting candidate countries. No animal outbreaks or travel-associated cases are included.",
    "15 EU/EEA and five candidate countries. Human infections only.",
  ],
  yellow_fever: [
    "Yellow fever",
    ["YFV"],
    65,
    "Reported yellow fever cases",
    "Confirmed human cases in the Americas during PAHO epidemiological weeks 1–47 of 2026. Calendar dates are derived from the week labels.",
    "Six reporting countries in the Americas, PAHO weeks 1–47.",
  ],
};
export const additionalMetrics = {};
export const nationalMetricIds = {
  rubella: "rubella_provisional_reported_cases",
  rsv: "rsv_positivity",
};
for (const [key, [name, , max, title, definition, coverage]] of Object.entries(
  additionalDiseases,
)) {
  const detection = Object.hasOwn(detectionFields, key);
  const id = key + (detection ? "_detections" : "_reported_cases");
  nationalMetricIds[key] = id;
  additionalMetrics[id] = {
    id,
    name: title ?? name + " detections",
    kind: "count",
    unit: detection ? "detections" : "cases",
    scale: [0, max],
    componentsRequired: false,
    definition:
      definition ??
      (key === "human_coronavirus" ? "Excludes SARS-CoV-2. " : "") +
        "WHO FluNet detections in specimens tested primarily for influenza. Testing volume varies. Counts do not measure population prevalence or individual cases.",
    coverage: coverage ?? "Laboratory detections. Testing volumes vary.",
  };
}
