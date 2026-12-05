// A source snapshot survives GeoJSON, project backup and IndexedDB restoration.
// It records a declared publisher and source coordinate, not survey validation.
export function parseHeritageProvenance(value, lng, lat) {
  if (value == null) return undefined;
  const fail = () => { throw new Error("开放遗产来源记录无效或与点位坐标不一致，请保留完整来源后重试。"); };
  if (typeof value !== "object" || Array.isArray(value) || value.schema !== 1 || value.dataset !== "whc001"
    || typeof value.propertyId !== "string" || typeof value.componentRef !== "string" || typeof value.sourceSha256 !== "string"
    || value.publisher !== "UNESCO" || !/^\d+$/.test(value.propertyId || "")
    || !/^\d+(?:bis|ter|rev)?(?:-\d+)?$/.test(value.componentRef || "")
    || value.componentRef.match(/^\d+/)?.[0] !== value.propertyId
    || !/^[a-f0-9]{64}$/.test(value.sourceSha256 || "")
    || value.coordinateRole !== "listed-component-point" || value.license !== "CC BY-SA 4.0"
    || !Array.isArray(value.sourceCoordinates) || value.sourceCoordinates.length !== 2
    || value.sourceCoordinates[0] !== lng || value.sourceCoordinates[1] !== lat) return fail();
  if (value.recordUrl !== `https://whc.unesco.org/en/list/${value.propertyId}/`
    || value.datasetUrl !== "https://data.unesco.org/explore/dataset/whc001/information/"
    || value.licenseUrl !== "https://creativecommons.org/licenses/by-sa/4.0/") return fail();
  if (![value.retrievedAt, value.sourceModifiedAt].every((v) => typeof v === "string" && Number.isFinite(Date.parse(v)))
    || !Number.isInteger(value.inscribedYear) || value.inscribedYear < 1978 || value.inscribedYear > 2200
    || !["Cultural", "Natural", "Mixed"].includes(value.category)
    || !Number.isInteger(value.componentCount) || value.componentCount < 1 || value.componentCount > 5000
    || !Array.isArray(value.countries) || value.countries.length > 30 || !value.countries.every((v) => typeof v === "string" && v.length < 150)
    || value.areaHectares != null && (!Number.isFinite(value.areaHectares) || value.areaHectares < 0)) return fail();
  const textFields = ["propertyName", "componentName", "criteria", "attribution"];
  if (textFields.some((k) => typeof value[k] !== "string" || value[k].length > 1000)) return fail();
  return { schema: 1, dataset: value.dataset, publisher: value.publisher, propertyId: value.propertyId, componentRef: value.componentRef,
    propertyName: value.propertyName, componentName: value.componentName, recordUrl: value.recordUrl, datasetUrl: value.datasetUrl,
    license: value.license, licenseUrl: value.licenseUrl, attribution: value.attribution, sourceSha256: value.sourceSha256,
    retrievedAt: value.retrievedAt, sourceModifiedAt: value.sourceModifiedAt, sourceCoordinates: [lng, lat],
    coordinateRole: value.coordinateRole, inscribedYear: value.inscribedYear, category: value.category, criteria: value.criteria,
    componentCount: value.componentCount, countries: [...value.countries], areaHectares: value.areaHectares ?? null };
}
