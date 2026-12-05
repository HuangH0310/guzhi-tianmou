import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { openHeritageRecords as records, openHeritageSource as source, openHeritagePhotos, componentSite, heritageSitesForIds, starterComponentIds } from "../src/openHeritage.js";
import { emptyProject, appendOpenHeritage, serializeProject, restoreProject, asGeoJson } from "../src/project.js";
import { parseGeoJson } from "../src/geodata.js";
const asset = (url) => readFile(new URL("../public" + url, import.meta.url));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

test("the heritage library is bound to a complete licensed UNESCO response and preserved original component positions", async () => {
  const bytes = await asset(source.rawUrl), response = JSON.parse(bytes);
  const manifest = JSON.parse(await asset("/data/unesco-china/source.json"));
  const metadata = JSON.parse(await asset("/data/unesco-china/source-metadata.json"));
  assert.equal(sha(bytes), source.rawSha256); assert.equal(manifest.rawSha256, source.rawSha256);
  assert.equal(metadata.metas.default.license, "CC BY-SA 4.0"); assert.equal(metadata.metas.default.publisher, "UNESCO");
  assert.equal(sha(await asset("/data/unesco-china/source-metadata.json")), manifest.metadataSha256);
  assert.equal(sha(await asset("/data/unesco-china/catalog.json")), manifest.catalogSha256);
  assert.deepEqual(JSON.parse(await asset("/data/unesco-china/catalog.json")), { source, records });
  assert.equal(response.total_count, records.length); assert.equal(source.recordCount, records.length);
  assert.equal(source.componentCount, records.reduce((n, r) => n + r.components.length, 0));
  assert.ok(Number.isFinite(Date.parse(source.retrievedAt))); assert.equal(source.sourceModifiedAt, metadata.metas.default.modified);
  const ids = new Set();
  for (const record of records) {
    const raw = response.results.find((r) => r.id_no === record.id); assert.ok(raw && raw.iso_codes.includes("CN"));
    assert.equal(record.inscribedYear, Number(raw.date_inscribed)); assert.equal(record.areaHectares, raw.area_hectares);
    const parts = JSON.parse(raw.components_list);
    for (const part of record.components) {
      assert.ok(!ids.has(part.id)); ids.add(part.id);
      const original = parts.find((p) => p.ref === part.ref); assert.ok(original);
      assert.equal(part.nameOriginal, original.name.trim()); assert.equal(part.lng, original.longitude); assert.equal(part.lat, original.latitude);
      const site = componentSite(record, part); assert.ok(site);
      assert.equal(site.precision_m, null); assert.equal(site.elevation_m, null); assert.equal(site.slope_deg, null);
      assert.notEqual(site.period, String(record.inscribedYear));
      assert.equal(site.heritage.coordinateRole, "listed-component-point");
    }
  }
});

test("serial properties use their real component points rather than the aggregate centroid", () => {
  const palaces = records.find((r) => r.id === "439");
  const sites = palaces.components.map((part) => componentSite(palaces, part));
  assert.equal(sites.find((s) => s.id === "whc-439-001").lng, 116.397151);
  assert.equal(sites.find((s) => s.id === "whc-439-002").lng, 123.455942);
  assert.ok(sites.every((s) => s.lng !== palaces.aggregatePoint.lon));
  const silkRoad = records.find((r) => r.id === "1442");
  assert.equal(silkRoad.transboundary, true); assert.ok(silkRoad.countries.length > 1);
  const daming = componentSite(silkRoad, silkRoad.components.find((p) => p.ref === "1442-003"));
  assert.equal(daming.lng, 108.958333333); assert.notEqual(daming.id, "demo-daming");
});

test("append, repeat, storage restore and GeoJSON export retain originals, notes, precision and provenance", () => {
  const original = emptyProject(); original.notes[original.datasets.sites[0].id] = "保留现场笔记";
  const before = structuredClone(original);
  const loaded = appendOpenHeritage(original, starterComponentIds);
  assert.equal(loaded.added, starterComponentIds.length); assert.deepEqual(original, before);
  assert.deepEqual(loaded.project.datasets.sites.slice(0, before.datasets.sites.length), before.datasets.sites);
  assert.deepEqual(loaded.project.notes, before.notes);
  const repeated = appendOpenHeritage(loaded.project, starterComponentIds);
  assert.equal(repeated.added, 0); assert.equal(repeated.project, loaded.project);
  const restored = restoreProject(JSON.stringify(serializeProject(loaded.project)));
  const sourceRows = loaded.project.datasets.sites.filter((s) => s.heritage);
  assert.deepEqual(restored.datasets.sites.filter((s) => s.heritage), sourceRows);
  assert.deepEqual(restored.notes, loaded.project.notes);
  const exported = asGeoJson("sites", sourceRows);
  assert.deepEqual(parseGeoJson(JSON.stringify(exported), "sites").features, sourceRows);
});

test("conflicting IDs are preserved, unknown selections fail atomically, and workload limits still apply", () => {
  const project = emptyProject(), proposed = heritageSitesForIds([starterComponentIds[0]])[0];
  const existing = { ...proposed, lng: proposed.lng + 0.01, recordSource: "用户的原始记录" }; delete existing.heritage;
  project.datasets.sites.push(existing); project.notes[existing.id] = "不能覆盖";
  const result = appendOpenHeritage(project, [existing.id]);
  assert.deepEqual(result.conflicts, [existing.id]); assert.equal(result.project, project); assert.equal(result.added, 0);
  assert.equal(project.notes[existing.id], "不能覆盖");
  assert.throws(() => appendOpenHeritage(project, ["unknown-source-part"]));
  const full = emptyProject(); full.datasets.sites = Array.from({ length: 5000 }, (_, i) => ({ ...full.datasets.sites[0], id: "own-" + i }));
  assert.throws(() => appendOpenHeritage(full, starterComponentIds), /过大|超过/); assert.equal(full.datasets.sites.length, 5000);
});

test("changed coordinates and unsafe source links cannot silently become valid provenance", () => {
  const rows = heritageSitesForIds([starterComponentIds[0]]);
  const changed = asGeoJson("sites", rows); changed.features[0].geometry.coordinates[0] += 0.0001;
  assert.throws(() => parseGeoJson(JSON.stringify(changed), "sites"), /来源记录/);
  const unsafe = asGeoJson("sites", rows); unsafe.features[0].properties.heritage = { ...rows[0].heritage, recordUrl: "javascript:alert(1)" };
  assert.throws(() => restoreProject(JSON.stringify({ ...serializeProject(emptyProject()), datasets: { ...serializeProject(emptyProject()).datasets, sites: unsafe } })), /来源记录/);
});

test("full component exports and independently licensed documentary photographs retain evidence", async () => {
  const exported = JSON.parse(await asset("/data/unesco-china/components.geojson"));
  assert.equal(exported.features.length, source.componentCount); assert.equal(exported.license, source.license);
  assert.equal(parseGeoJson(JSON.stringify(exported), "sites").features.length, source.componentCount);
  const manifest = JSON.parse(await asset("/data/heritage-photos/sources.json")); assert.deepEqual(manifest, openHeritagePhotos);
  for (const photo of openHeritagePhotos) {
    assert.ok(records.some((r) => r.id === photo.propertyId)); assert.ok(photo.author && /^https:\/\/commons.wikimedia.org/.test(photo.sourceUrl));
    assert.ok(["CC0", "CC BY 2.0", "CC BY-SA 4.0"].includes(photo.license));
    const bytes = await asset(photo.url); assert.equal(bytes.readUInt16BE(0), 0xffd8); assert.equal(bytes.length, photo.bytes); assert.equal(sha(bytes), photo.sha256);
  }
});
