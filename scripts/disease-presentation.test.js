import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { formatValue } from "../src/lib/surveillance/catalog.js";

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
    const { default: useDengueData } = await server.ssrLoadModule(
      "/src/hooks/useDengueData.js",
    );
    const { default: useInfluenzaData } = await server.ssrLoadModule(
      "/src/hooks/useAutomaticInfluenzaData.js",
    );
    const { dengueForArea, dengueAreaColor, dengueAreaDescription } =
      await server.ssrLoadModule("/src/lib/surveillance/dengueView.js");
    const render = (component, props) =>
      renderToStaticMarkup(React.createElement(component, props));
    const dengue = useDengueData(true);
    assert.equal(dengue.observations.size, 194);
    assert.equal(dengue.coverage.reportedLocations, 161);
    assert.equal(dengue.observations.get("IND").value, 33864);
    assert.equal(dengue.observations.get("CHN").value, 431);
    assert.equal(dengue.observations.get("VNM").value, 8898);
    assert.equal(dengue.observations.get("BRA").value, 18756);
    assert.equal(dengue.observations.get("IND").period.granularity, "month");
    assert.equal(dengue.observations.get("VNM").period.granularity, "week");
    assert.equal(useDengueData(false).observations.size, 0);
    assert.equal(useInfluenzaData(false).observations.size, 0);
    assert.ok(useInfluenzaData(true).observations.size > 0);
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
    assert.equal(dengueForArea(tex, dengue.observations).status, "missing");
    assert.equal(dengueForArea(vir, dengue.observations).value, 0);
    assert.notEqual(
      dengueAreaColor(vir, dengue.observations, dengue.color),
      dengueAreaColor(tex, dengue.observations, dengue.color),
    );
    assert.match(render(Card, { name: "Brazil", value: 25 }), /25.00%/);
    const zero = render(Card, {
      name: "Virgin Islands",
      value: 0,
      formattedValue: formatValue(0, dengue.metric),
    });
    assert.match(zero, /0 cases/);
    assert.doesNotMatch(zero, /%/);
    const influenzaKey = render(Key, {});
    const dengueKey = render(Key, {
      metric: dengue.metric,
      metricColor: dengue.color,
      reportingNote: "Reporting periods vary by country.",
    });
    assert.match(influenzaKey, /100%/);
    assert.match(dengueKey, /100,000\+/);
    assert.match(dengueKey, /Reporting periods vary/);
    assert.doesNotMatch(dengueKey, /<select|%|Influenza|[·•]/);
    const common = {
      open: false,
      metric: "positivity",
      mexicoMode: false,
      data: {
        week: "2026-11-16",
        cdcWeek: "2026-12-05",
        phacWeek: "2026-12-05",
      },
    };
    const influenza = render(Dialog, common);
    assert.match(influenza, /WHO reporting week starting/);
    const india = render(Dialog, {
      ...common,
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
    const brazil = render(Dialog, {
      ...common,
      dengue,
      dengueObservation: dengue.observations.get("BRA"),
    });
    assert.match(brazil, /18,756 reported cases/);
    assert.match(brazil, /PAHO \/ PLISA/);
    assert.match(brazil, /CC BY-NC-SA 3.0 IGO/);
    assert.match(brazil, /CC BY-NC-SA 4.0/);
    assert.match(brazil, /This adaptation was not created by PAHO/);
    assert.doesNotMatch(brazil, /WHO data terms|[·•]/);
    assert.equal(render(Key, {}), influenzaKey);
    assert.equal(render(Dialog, common), influenza);
  } finally {
    await server.close();
  }
});
