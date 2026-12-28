import test from "node:test";
import fs from "node:fs";
import {
  influenzaMapData,
  dengueMapData,
} from "../../../src/lib/mapSnapshots.js";
const readMap = (name) =>
  JSON.parse(
    fs.readFileSync(
      new URL(`../../../src/data/maps/${name}.json`, import.meta.url),
    ),
  );
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { formatValue } from "../../../src/lib/surveillance/catalog.js";

test("one worldwide dengue map changes country source details, units and dates without a reporting selector", async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  try {
    const { default: Card } = await server.ssrLoadModule(
      "/src/components/explorer/SelectionCard.jsx",
    );
    const { default: Key } = await server.ssrLoadModule(
      "/src/components/explorer/MapKey.jsx",
    );
    const { default: Dialog } = await server.ssrLoadModule(
      "/src/components/explorer/LearnMoreDialog.jsx",
    );
    const { presentInfluenzaDetails, presentDengueDetails } =
      await server.ssrLoadModule("/src/lib/views/detailPresentation.js");
    const { buildInfluenzaView } = await server.ssrLoadModule(
      "/src/lib/views/influenzaView.js",
    );
    const { buildDengueView } = await server.ssrLoadModule(
      "/src/lib/views/dengueView.js",
    );
    const { dengueForArea, dengueAreaColor, dengueAreaDescription } =
      await server.ssrLoadModule("/src/lib/surveillance/dengueView.js");
    const render = (component, props) =>
      renderToStaticMarkup(React.createElement(component, props));
    const map = readMap("dengue");
    const detail = readMap("dengue-details");
    const dengue = {
      ...dengueMapData(map),
      observations: new Map(Object.entries(detail.observations)),
      sourceProfiles: detail.sourceProfiles,
    };
    assert.equal(dengue.observations.size, 245);
    assert.equal(dengue.coverage.reportedStates, 44);
    assert.equal(dengue.coverage.reportedLocations, 162);
    assert.equal(dengue.coverage.reportingYear, 2026);
    assert.equal(dengue.coverage.reportedProvinces, 0);
    assert.equal(dengue.coverage.annual, 0);
    assert.equal(dengue.coverage.yearToDate, 1);
    assert.equal(dengue.observations.get("IND").value, 33864);
    assert.equal(dengue.observations.get("CHN").value, 431);
    assert.equal(dengue.observations.get("VNM").value, 8898);
    assert.equal(dengue.observations.get("BRA").value, 18756);
    assert.equal(dengue.observations.get("IND").period.granularity, "month");
    assert.equal(dengue.observations.get("VNM").period.granularity, "week");
    assert.equal(dengueMapData(map, false).observations.size, 0);
    assert.equal(
      influenzaMapData(readMap("influenza"), false).observations.size,
      0,
    );
    assert.ok(
      influenzaMapData(readMap("influenza"), true).observations.size > 0,
    );
    const son = {
      id: "MX-SON",
      properties: { name: "Sonora", adm0_a3: "MEX" },
    };
    const tex = { id: "US-TX", properties: { name: "Texas", adm0_a3: "USA" } };
    const vir = { id: "850", properties: { name: "Virgin Islands" } };
    assert.equal(dengueForArea(son, dengue.observations).value, 3649);
    assert.match(
      dengueAreaDescription(son, dengue.observations),
      /national value, not state/,
    );
    assert.equal(dengueForArea(tex, dengue.observations).value, 49);
    assert.match(
      dengueAreaDescription(tex, dengue.observations),
      /Texas residents/,
    );
    assert.equal(dengueForArea(vir, dengue.observations).value, 0);
    assert.notEqual(
      dengueAreaColor(vir, dengue.observations, dengue.color),
      dengueAreaColor(
        { properties: { name: "Antarctica" } },
        dengue.observations,
        dengue.color,
      ),
    );
    assert.match(
      render(Card, { name: "Brazil", formattedValue: "25.00%" }),
      /25.00%/,
    );
    assert.match(render(Card, { name: "Brazil" }), /No data/);
    const zero = render(Card, {
      name: "Virgin Islands",
      formattedValue: formatValue(0, dengue.metric),
    });
    assert.match(zero, /0 cases/);
    assert.doesNotMatch(zero, /%/);
    const idle = { status: "idle", data: null };
    const influenzaLegend = buildInfluenzaView({
      data: influenzaMapData(readMap("influenza")),
      details: idle,
    }).legend;
    const dengueLegend = buildDengueView({
      dengue,
      details: idle,
    }).legend;
    const influenzaKey = render(Key, influenzaLegend);
    const dengueKey = render(Key, dengueLegend);
    assert.match(influenzaKey, /100%/);
    assert.match(dengueKey, /100,000\+/);
    assert.match(dengueKey, /Reporting periods vary/);
    assert.doesNotMatch(dengueKey, /<select|%|Influenza|[·•]/);
    // The optional second scale must render independently without changing
    // the existing single-legend views.
    assert.doesNotMatch(influenzaKey, /key-secondary/);
    assert.doesNotMatch(dengueKey, /key-secondary/);
    const dualKey = render(Key, {
      ...dengueLegend,
      title: "Synthetic national monthly reports",
      secondary: {
        title: "Synthetic regional year-to-date reports",
        unitLabel: "cases",
        scale: [0, 3000],
        metricColor: () => "#154e9e",
        maxSuffix: "+",
        reportingNote: "Separate reporting period.",
      },
    });
    assert.match(dualKey, /Synthetic national monthly reports/);
    assert.match(dualKey, /Synthetic regional year-to-date reports/);
    assert.match(dualKey, /3,000\+/);
    assert.match(dualKey, /100,000\+/);
    assert.match(dualKey, /#154e9e/);
    assert.match(dualKey, /Separate reporting period/);
    assert.equal((dualKey.match(/class="key-gradient"/g) ?? []).length, 2);

    const common = {
      open: false,
      data: {
        week: "2026-11-16",
        cdcWeek: "2026-12-05",
        phacWeek: "2026-12-05",
      },
    };
    const renderInfluenza = () =>
      render(Dialog, {
        open: false,
        ...presentInfluenzaDetails(common),
      });
    const renderDengue = (model) =>
      render(Dialog, {
        open: false,
        ...presentDengueDetails(model, model.selectedRegion),
      });
    const influenza = renderInfluenza();
    assert.match(influenza, /WHO reporting week starting/);
    assert.doesNotMatch(influenza, /<select|Additional Mexico state report/);
    const mexicoMap = readMap("mexico/2026-12-05");
    const mexicoIndex = readMap("mexico-catalog");
    const mexico = {
      ready: true,
      selectedObservation: mexicoMap.find(
        (row) => row.areaId === son.id && row.patientSetting === "outpatient",
      ),
      breakdown: mexicoMap.filter(
        (row) => row.areaId === son.id && row.patientSetting !== "pooled",
      ),
      periods: mexicoIndex.periods,
      periodEnd: "2026-12-05",
      source: mexicoIndex.source,
      patientSetting: "outpatient",
      validCount: 32,
    };
    const mexicoView = buildInfluenzaView({
      data: influenzaMapData(readMap("influenza")),
      selectedRegion: son,
      details: { status: "ready", data: readMap("influenza-details") },
      mexico,
      mexicoDetails: {
        status: "ready",
        data: readMap("mexico-details/2026-12-05"),
      },
    });
    const mexicoDialog = render(Dialog, {
      open: false,
      ...presentInfluenzaDetails(mexicoView.details, son),
    });
    assert.match(mexicoDialog, /16.64%/);
    assert.match(mexicoDialog, /Additional Mexico state report/);
    assert.match(mexicoDialog, /50.00%/);
    assert.match(mexicoDialog, /Symptom-onset week/);
    assert.match(mexicoDialog, /Patient setting/);
    assert.match(mexicoDialog, /Mexico DGE/);
    assert.doesNotMatch(
      mexicoDialog,
      /mexico_classified_share|outside Mexico|Gray: no classified cases/,
    );
    const mexicoError = render(Dialog, {
      open: false,
      ...presentInfluenzaDetails(
        {
          ...mexicoView.details,
          mexicoReport: {
            ...mexicoView.details.mexicoReport,
            loadState: { error: new Error("unavailable") },
          },
        },
        son,
      ),
    });
    assert.match(mexicoError, /16.64%/);
    assert.match(mexicoError, /Retry Mexico report/);
    const india = renderDengue({
      dengue,
      dengueObservation: dengue.observations.get("IND"),
    });
    assert.match(india, /33,864 reported cases/);
    assert.match(india, /Oct 1, 2026/);
    assert.match(india, /Oct 31, 2026/);
    assert.match(india, /WHO data terms/);
    assert.doesNotMatch(
      india,
      /CC BY-NC-SA 3.0 IGO|WHO reporting week|CDC week|PHAC week|[·•]/,
    );
    const brazil = renderDengue({
      dengue,
      dengueObservation: dengue.observations.get("BRA"),
    });
    assert.match(brazil, /18,756 reported cases/);
    assert.match(brazil, /PAHO \/ PLISA/);
    assert.match(brazil, /CC BY-NC-SA 3.0 IGO/);
    assert.match(brazil, /CC BY-NC-SA 4.0/);
    assert.match(brazil, /This adaptation was not created by PAHO/);
    assert.doesNotMatch(brazil, /WHO data terms|[·•]/);
    const us = renderDengue({
      dengue,
      dengueObservation: dengue.observations.get("USA"),
    });
    assert.match(us, /1,814 reported cases/);
    assert.match(us, /Year-to-date report/);
    assert.match(us, /Dec 15, 2026/);
    assert.match(us, /Locally acquired:.*712/);
    assert.match(us, /Travel associated:.*1,102/);
    assert.match(us, /territories excluded/i);
    assert.match(us, /does not imply endorsement by CDC/);
    assert.doesNotMatch(us, /WHO data terms|CC BY-NC-SA 3.0 IGO|[·•]/);
    assert.equal(dengue.observations.get("CAN").status, "missing");
    const ontarioArea = {
      id: "CA-ON",
      properties: { name: "Ontario", adm0_a3: "CAN" },
    };
    const canada = renderDengue({
      dengue,
      selectedRegion: ontarioArea,
      dengueObservation: dengueForArea(ontarioArea, dengue.observations),
    });
    assert.match(
      canada,
      /No official 2026 province-level dengue case report was verified for Ontario/,
    );
    assert.doesNotMatch(
      canada,
      /48 reported cases|Historical annual report|CC BY 4.0|[·•]/,
    );
    const texas = renderDengue({
      dengue,
      dengueObservation: dengueForArea(tex, dengue.observations),
    });
    assert.match(texas, /Texas.*state observation/);
    assert.match(texas, /49 reported cases/);
    assert.match(texas, /Travel associated:.*49/);
    assert.match(texas, /Not separately listed/);
    assert.doesNotMatch(
      texas,
      /1,814 reported cases|Territories excluded from the US total/,
    );
    assert.equal(render(Key, influenzaLegend), influenzaKey);
    assert.equal(renderInfluenza(), influenza);
    const genericKey = render(Key, {
      title: "Custom rate",
      unitLabel: "per 100,000",
      scale: [20, 80],
      metricColor: () => "#fff",
      unavailableLabel: "Not reported",
    });
    assert.match(genericKey, /Custom rate/);
    assert.match(genericKey, />20</);
    assert.match(genericKey, />50</);
    assert.match(genericKey, />80</);
    assert.match(genericKey, /Not reported/);
    const genericSlots = {
      open: false,
      controls: React.createElement("p", null, "Custom controls"),
      content: React.createElement("p", null, "Custom details"),
    };
    const genericDialog = render(Dialog, genericSlots);
    assert.match(genericDialog, /Custom controls/);
    assert.match(genericDialog, /Custom details/);
    const loading = render(Dialog, {
      ...genericSlots,
      loadState: { loading: true },
    });
    assert.match(loading, /Custom controls/);
    assert.match(loading, /Loading source details/);
    assert.doesNotMatch(loading, /Custom details/);
    const error = render(Dialog, {
      ...genericSlots,
      loadState: { error: new Error("unavailable") },
    });
    assert.match(error, /Retry loading data/);
    assert.doesNotMatch(error, /Custom details/);
  } finally {
    await server.close();
  }
});

test("initial render is an empty globe and does not start any disease resource", async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  try {
    const { default: App } = await server.ssrLoadModule("/src/App.jsx");
    const { datasetResource } = await server.ssrLoadModule(
      "/src/lib/datasetLoaders.js",
    );
    const html = renderToStaticMarkup(React.createElement(App));
    assert.match(html, /Choose a disease to begin/);
    assert.match(html, /Choose a disease to view reported data/);
    assert.doesNotMatch(
      html,
      /Currently viewing:|Reported dengue cases|Influenza — test positivity/,
    );
    for (const key of [
      "influenza.json",
      "dengue.json",
      "influenza-details.json",
      "dengue-details.json",
    ])
      assert.equal(datasetResource(key).getSnapshot().status, "idle");
    assert.equal(
      datasetResource("mexico-catalog.json", "period-index").getSnapshot()
        .status,
      "idle",
    );
  } finally {
    await server.close();
  }
});
