// Exercise the real private loader without exposing a listening port.
import assert from "node:assert/strict";
import { geoOrthographic } from "d3";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import {
  allCountries,
  globeAreasFor,
  REGION_ZOOM_SCALE,
  focusScaleForGeography,
} from "../../src/lib/globeAreas.js";
import { NO_DATA_COLOR } from "../../src/lib/influenza.js";
import { searchDiseases } from "../../src/lib/diseaseCatalogData.js";
const expected = {
  rubella: 79,
  rsv: 93,
  adenovirus: 54,
  bocavirus: 44,
  human_coronavirus: 46,
  metapneumovirus: 53,
  parainfluenza: 51,
  rhinovirus: 49,
  cholera: 30,
  mpox: 8,
  west_nile: 21,
  yellow_fever: 7,
};
const server = await createServer({
  mode: "national-local",
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
});
const original = globalThis.fetch;
try {
  const route = server.middlewares.stack.find(
    (m) => m.route === "/_local-national",
  );
  const request = (url, host = "localhost") => {
    let response;
    route.handle(
      { url, headers: { host }, method: "GET" },
      {
        writeHead(status) {
          this.status = status;
          return this;
        },
        end(body) {
          response = new Response(body, { status: this.status });
        },
      },
    );
    return response;
  };
  assert.equal(request("/rsv.json", "example.com").status, 404);
  assert.equal(request("/../.env").status, 404);
  globalThis.fetch = async (url) => {
    assert.ok(url.startsWith(route.route + "/"));
    return request(url.slice(route.route.length));
  };
  const { datasetResource } = await server.ssrLoadModule(
    "/src/lib/datasetLoaders.js",
  );
  const { buildNationalView, nationalMapData } = await server.ssrLoadModule(
    "/src/lib/views/nationalView.js",
  );
  const { presentNationalDetails } = await server.ssrLoadModule(
    "/src/lib/views/detailPresentation.js",
  );
  const { worldRegions: regions } = await server.ssrLoadModule(
    "/src/lib/worldRegions.js",
  );
  const catalog = await datasetResource("diseaseCatalog").load();
  assert.equal(catalog.diseases.length, 15);
  for (const disease of catalog.diseases) {
    const { id, name, resources } = disease;
    assert.ok(searchDiseases(catalog.diseases, name).includes(disease));
    if (["influenza", "dengue", "measles"].includes(id)) {
      assert.ok(await datasetResource(resources.map).load());
      continue;
    }
    const data = nationalMapData(
      await datasetResource(resources.map).load(),
      true,
    );
    const detail = datasetResource(resources.details);
    assert.equal(detail.getSnapshot().status, "idle");
    const view = buildNationalView(disease, data, detail.getSnapshot(), null);
    const mapped = allCountries.filter(
      (area) => view.globe.getAreaColor(area) !== NO_DATA_COLOR,
    );
    assert.equal(mapped.length, expected[id], id);
    const expectedRegions = {
      west_nile: 115,
      mpox: 81,
      cholera: 51,
      yellow_fever: 66,
      rubella: 98,
      rsv: 56,
      adenovirus: 42,
      bocavirus: 28,
      human_coronavirus: 51,
      metapneumovirus: 51,
      parainfluenza: 42,
    };
    const mode = view.globe.geographyMode;
    const countries = view.coverage.flatMap((c) => c.countries);
    assert.equal(countries.filter((c) => c.national).length, mapped.length);
    assert.equal(
      countries.reduce((s, c) => s + c.regional, 0),
      expectedRegions[id] ?? 0,
    );
    assert.equal(view.reported.length, expectedRegions[id] ?? 0);
    const zoomed = globeAreasFor(mode, REGION_ZOOM_SCALE);
    const regional = zoomed.regions.filter(
      (area) => view.globe.getAreaColor(area) !== NO_DATA_COLOR,
    );
    assert.equal(regional.length, expectedRegions[id] ?? 0, id);
    assert.equal(globeAreasFor(mode, REGION_ZOOM_SCALE - 1).regions.length, 0);
    for (const area of regional) {
      assert.ok(zoomed.regions.includes(area));
      assert.equal(focusScaleForGeography(area, 200, mode), REGION_ZOOM_SCALE);
    }
    const nationalTotal = {
      human_coronavirus: 1074,
      metapneumovirus: 532,
      parainfluenza: 783,
    }[id];
    if (nationalTotal) {
      const us = zoomed.regions.filter((a) => a.properties.adm0_a3 === "USA");
      assert.equal(us.length, 10);
      const { ticks, metricColor, scale } = view.legend;
      assert.deepEqual([ticks[0], ticks.at(-1)], scale);
      assert.ok(nationalTotal <= scale[1]);
      assert.equal(
        new Set(us.map((area) => view.globe.getAreaColor(area))).size,
        10,
      );
      assert.notEqual(metricColor(0), metricColor(1));
      assert.notEqual(metricColor(0), NO_DATA_COLOR);
      for (const area of [...mapped, ...regional]) {
        if (area.id.startsWith("MX-")) continue;
        const value = view.getObservation(area).value;
        assert.ok(value <= scale[1]);
        assert.equal(view.globe.getAreaColor(area), metricColor(value));
      }
      if (id === "human_coronavirus")
        assert.notEqual(metricColor(230), metricColor(1074));
      if (id === "metapneumovirus")
        assert.notEqual(metricColor(17), metricColor(132));
      assert.equal(data.observations.get("USA").value, nationalTotal);
      assert.equal(
        us.reduce((sum, a) => sum + view.getObservation(a).value, 0),
        nationalTotal,
      );
      for (const area of regions.filter(
        (a) => a.properties.adm0_a3 === "USA",
      )) {
        assert.equal(view.getObservation(area), null);
        assert.equal(view.globe.getAreaColor(area), NO_DATA_COLOR);
      }
      for (const area of us) {
        assert.ok(area.properties.hhsRegion);
        assert.deepEqual(view.getObservation(area).period, {
          start: "2026-12-06",
          end: "2026-12-12",
        });
      }
    }
    if (id === "west_nile") {
      for (const [code, value] of Object.entries({
        "US-TX": 108,
        "US-AK": null,
        "CA-QC": 53,
        "CA-MB": 20,
        "CA-ON": null,
      })) {
        assert.equal(
          view.getObservation(regions.find((a) => a.id === code))?.value ??
            null,
          value,
        );
      }
    }
    if (
      view.metric.unit === "detections" &&
      regional.some((area) => area.id.startsWith("MX-"))
    ) {
      const projection = geoOrthographic()
        .scale(REGION_ZOOM_SCALE)
        .translate([425, 425]);
      const scope = view.globe.getRegionalScope(
        projection.rotate([102, -23]),
        850,
        850,
      );
      assert.equal(scope, "MEX");
      assert.equal(
        view.globe.getRegionalScope(projection.rotate([-140, -35]), 850, 850),
        null,
      );
      const area = regional.find((r) => r.id.startsWith("MX-"));
      const focused = buildNationalView(
        disease,
        data,
        detail.getSnapshot(),
        area,
        scope,
      );
      assert.equal(
        focused.globe.getAreaColor(area),
        focused.legend.secondary.metricColor(focused.selection.value),
      );
    }
    const samples = {
      mpox: {
        USA: 1866,
        "US-NY": 280,
        CAN: 107,
        "CA-ON": 67,
        "CA-YT": null,
        "CA-SK": 0,
        MEX: 142,
        "MX-CMX": 58,
        ZAF: 19,
        "AUS-2654": 88,
        AUS: null,
      },
      rubella: { "JP-13": 1, "JP-01": 0, USA: 0 },
      yellow_fever: {
        "COL-1398": 3,
        "COL-1399": null,
        "BR-SP": 11,
        "US-ID": null,
      },
      cholera: { USA: 4 },
      rsv: { "GB-WLS": 0, "CA-YT": 0, "US-TX": 8.81, "US-AL": null },
      west_nile: { "IT-RM": 69 },
      adenovirus: { "CA-ON": 89, USA: 1040 },
    };
    for (const [key, expectedValue] of Object.entries(samples[id] ?? {})) {
      const region = regions.find(
        (r) => r.id === key || r.properties.iso_3166_2 === key,
      );
      const value = region
        ? view.getObservation(region)?.value
        : data.observations.get(key)?.value;
      assert.equal(value ?? null, expectedValue, id + " " + key);
    }
    await detail.load();
    for (const area of [...mapped, ...regional]) {
      const selected = buildNationalView(
        disease,
        data,
        detail.getSnapshot(),
        area,
      );
      const panel = renderToStaticMarkup(
        presentNationalDetails(selected.details, area).content,
      );
      assert.ok(
        panel.includes(selected.selection.formattedValue) &&
          panel.includes(selected.selection.status) &&
          panel.includes(selected.details.source.publisher),
        id,
      );
    }
    console.log(name, mapped.length, "national", regional.length, "regional");
  }
} finally {
  globalThis.fetch = original;
  await server.close();
}
