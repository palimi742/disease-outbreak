// Exercise the real private loader without exposing a listening port.
import assert from "node:assert/strict";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import {
  allCountries,
  regions,
  globeAreasFor,
  REGION_ZOOM_SCALE,
  focusScaleForGeography,
} from "../../src/lib/globeAreas.js";
import { NO_DATA_COLOR } from "../../src/lib/influenza.js";
import { searchDiseases } from "../../src/lib/diseaseCatalogData.js";
const expected = {
  rubella: 78,
  rsv: 92,
  adenovirus: 53,
  bocavirus: 44,
  human_coronavirus: 45,
  metapneumovirus: 52,
  parainfluenza: 50,
  rhinovirus: 49,
  cholera: 29,
  mpox: 5,
  west_nile: 21,
  yellow_fever: 6,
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
      west_nile: 49,
      adenovirus: 31,
      bocavirus: 28,
      human_coronavirus: 31,
      metapneumovirus: 30,
      parainfluenza: 32,
    };
    const mode = view.globe.geographyMode;
    const zoomed = globeAreasFor(mode, REGION_ZOOM_SCALE);
    const regional = regions.filter(
      (area) => view.globe.getAreaColor(area) !== NO_DATA_COLOR,
    );
    assert.equal(regional.length, expectedRegions[id] ?? 0, id);
    assert.equal(globeAreasFor(mode, REGION_ZOOM_SCALE - 1).regions.length, 0);
    for (const area of regional) {
      assert.ok(zoomed.regions.includes(area));
      assert.equal(focusScaleForGeography(area, 200, mode), REGION_ZOOM_SCALE);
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
    if (regional.some((area) => area.id.startsWith("MX-"))) {
      const scope = view.globe.getRegionalScope({
        scale: () => REGION_ZOOM_SCALE,
      });
      const area = regional[0];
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
