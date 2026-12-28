import test from "node:test";
import assert from "node:assert/strict";
import { createDataResource } from "../../../src/lib/dataResource.js";
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
test("resources stay idle until selected, deduplicate concurrent loads and reuse successful data", async () => {
  let calls = 0;
  const gate = deferred();
  const resource = createDataResource(() => {
    calls++;
    return gate.promise;
  });
  const other = createDataResource(() => {
    throw new Error("unselected disease loaded");
  });
  assert.equal(calls, 0);
  assert.equal(resource.getSnapshot().status, "idle");
  const first = resource.load(),
    second = resource.load();
  assert.equal(first, second);
  assert.equal(resource.getSnapshot().status, "loading");
  gate.resolve({ value: 49 });
  await first;
  assert.equal(calls, 1);
  assert.equal(resource.getSnapshot().data.value, 49);
  await resource.load();
  assert.equal(calls, 1);
  assert.equal(other.getSnapshot().status, "idle");
});
test("failed loads expose an error and can retry without keeping stale data", async () => {
  let calls = 0;
  const error = new Error("offline");
  const resource = createDataResource(() =>
    ++calls === 1 ? Promise.reject(error) : Promise.resolve({ value: 0 }),
  );
  await assert.rejects(resource.load(), /offline/);
  assert.equal(resource.getSnapshot().status, "error");
  assert.equal(resource.getSnapshot().data, null);
  await resource.load();
  assert.equal(resource.getSnapshot().status, "ready");
  assert.equal(resource.getSnapshot().data.value, 0);
});
test("pending disease requests remain isolated when a user switches before completion", async () => {
  const fluGate = deferred(),
    dengueGate = deferred();
  const flu = createDataResource(() => fluGate.promise),
    dengue = createDataResource(() => dengueGate.promise);
  const fluLoad = flu.load(),
    dengueLoad = dengue.load();
  dengueGate.resolve("dengue");
  await dengueLoad;
  fluGate.resolve("influenza");
  await fluLoad;
  assert.equal(dengue.getSnapshot().data, "dengue");
  assert.equal(flu.getSnapshot().data, "influenza");
});
