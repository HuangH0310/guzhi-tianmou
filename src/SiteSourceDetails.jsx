import { ExternalLink } from "lucide-react";

export function SiteSourceDetails({ site }) {
  if (!site) return null;
  const record = site.heritage;
  return <details className="site-source-details"><summary>来源与位置说明</summary><p>{site.recordSource || "未提供逐点来源"}</p><p>原始 WGS84：{String(site.lng)}° E / {String(site.lat)}° N<br />来源坐标位数不表示测量精度；精度与地形属性按实际资料显示。</p>{record && <><p>UNESCO 名录 {record.propertyId} · 组成部分 {record.componentRef}<br />{record.componentName}<br />{record.inscribedYear} 年列入名录；{record.criteria}<br />来源更新：{record.sourceModifiedAt}；获取：{record.retrievedAt}<br />名录组成点不表示保护边界。面积如有记录，为整个名录项目面积。</p><p><a href={record.recordUrl} target="_blank" rel="noreferrer">发布机构原始档案 <ExternalLink size={11} /></a> · <a href={record.licenseUrl} target="_blank" rel="noreferrer">{record.license}</a></p><p>数据快照 SHA-256<br /><code>{record.sourceSha256}</code></p></>}</details>;
}
