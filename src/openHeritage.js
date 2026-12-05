import catalog from "./openHeritageCatalog.json" with { type: "json" };
import photographs from "./openHeritagePhotos.json" with { type: "json" };

export const openHeritageRecords = catalog.records;
export const openHeritageSource = catalog.source;
export const categoryName = (value) => ({ Cultural: "文化遗产", Natural: "自然遗产", Mixed: "文化与自然遗产" }[value] || "未分类");
export const openHeritagePhotos = photographs;
export function componentSite(record, part) {
  if (!part?.hasPosition || !Number.isFinite(part.lng) || !Number.isFinite(part.lat)) return null;
  const source = openHeritageSource;
  const name = record.components.length === 1 ? record.name : part.name !== part.nameOriginal ? part.name : `${record.name} · ${part.name}`;
  return { id: part.id, name,
    period: "多时期（详见来源）", type: categoryName(record.category),
    location: record.transboundary ? "跨国遗产组成部分 · 所在地详见原始档案" : "中国 · 世界遗产组成部分",
    lng: part.lng, lat: part.lat, isDemo: false, precision_m: null, elevation_m: null, slope_deg: null, aspect_deg: null, tpi: null,
    terrainSource: "名录未提供测绘地形属性", recordSource: `${source.attribution}；${record.sourceUrl}；组成部分 ${part.ref}；${source.license}；快照 ${source.retrievedAt.slice(0, 10)}；名录参考位置，精度未提供`,
    heritage: { schema: 1, dataset: "whc001", publisher: source.publisher, propertyId: record.id, componentRef: part.ref,
      propertyName: record.name, componentName: part.nameOriginal, recordUrl: record.sourceUrl, datasetUrl: source.datasetUrl,
      license: source.license, licenseUrl: source.licenseUrl, attribution: source.attribution, sourceSha256: source.rawSha256,
      retrievedAt: source.retrievedAt, sourceModifiedAt: source.sourceModifiedAt, sourceCoordinates: [part.lng, part.lat],
      coordinateRole: "listed-component-point", inscribedYear: record.inscribedYear, category: record.category, criteria: record.criteria,
      countries: [...record.countries], componentCount: record.components.length, areaHectares: record.areaHectares } };
}
const componentIndex = new Map(openHeritageRecords.flatMap((record) => record.components.map((part) => [part.id, { record, part }])));
export function heritageSitesForIds(ids) {
  if (!Array.isArray(ids) || ids.length > 5000) throw new Error("请选择有效的开放遗产组成部分。");
  return [...new Set(ids)].map((id) => {
    const item = componentIndex.get(id), site = item && componentSite(item.record, item.part);
    if (!site) throw new Error("所选组成部分不存在或没有有效坐标，尚未更改项目。");
    return site;
  });
}
const starterProperties = new Set(["441", "449", "912", "1003", "1039", "1114", "1389", "1474", "1592", "1736"]);
const silkRoadParts = new Set(["1442-001", "1442-002", "1442-003", "1442-004", "1442-030", "1442-031", "1442-032", "1442-033"]);
export const starterComponentIds = openHeritageRecords.flatMap((record) => record.components.filter((part) => part.hasPosition && (starterProperties.has(record.id) || silkRoadParts.has(part.ref))).map((part) => part.id));
export const findHeritagePhoto = (site) => site?.heritage && photographs.find((photo) => photo.propertyId === site.heritage.propertyId);
