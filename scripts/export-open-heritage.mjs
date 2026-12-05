import { writeFile } from "node:fs/promises";
import { openHeritageRecords, heritageSitesForIds, openHeritageSource } from "../src/openHeritage.js";
import { asGeoJson } from "../src/project.js";
const ids = openHeritageRecords.flatMap((record) => record.components.filter((part) => part.hasPosition).map((part) => part.id));
const sites = heritageSitesForIds(ids);
await writeFile(new URL("../public/data/unesco-china/components.geojson", import.meta.url), JSON.stringify({
  ...asGeoJson("sites", sites), attribution: openHeritageSource.attribution,
  license: openHeritageSource.license, license_url: openHeritageSource.licenseUrl,
}, null, 2));
console.log("Exported", sites.length, "unaltered source component positions and provenance.");
