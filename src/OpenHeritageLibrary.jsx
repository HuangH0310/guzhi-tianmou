import { useEffect, useMemo, useState } from "react";
import { BookOpen, Search, Database, ExternalLink, Download, MapPin, Plus, Check, FileText, ChevronRight } from "lucide-react";
import { HeritageMap } from "./HeritageMap.jsx";
import { asGeoJson, download } from "./project.js";
import { openHeritageRecords, openHeritageSource as source, openHeritagePhotos, categoryName, componentSite, starterComponentIds } from "./openHeritage.js";
import "./openHeritage.css";

const POINTS = { points: true, waterways: false, routes: false, boundaries: false, hazards: false };
function initialRecord() { const id = new URLSearchParams(window.location.hash.split("?")[1]).get("record"); return openHeritageRecords.some((r) => r.id === id) ? id : "1592"; }
const date = (value) => value ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value)) : "未提供";

export default function OpenHeritageLibrary({ project, onLoadHeritage, onViewSite }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [recordId, setRecordId] = useState(initialRecord);
  const [partId, setPartId] = useState("");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { const change = () => { setRecordId(initialRecord()); setPartId(""); }; window.addEventListener("hashchange", change); return () => window.removeEventListener("hashchange", change); }, []);
  const record = openHeritageRecords.find((r) => r.id === recordId) || openHeritageRecords[0];
  const sites = useMemo(() => record.components.map((part) => componentSite(record, part)).filter(Boolean), [record]);
  const selected = sites.find((s) => s.id === partId) || sites[0];
  const existing = new Map(project.datasets.sites.map((site) => [site.id, site]));
  const matches = (site) => existing.get(site.id)?.lng === site.lng && existing.get(site.id)?.lat === site.lat;
  const allAdded = sites.length > 0 && sites.every(matches);
  const photo = openHeritagePhotos.find((p) => p.propertyId === record.id);
  const filtered = useMemo(() => openHeritageRecords.filter((r) => (category === "all" || r.category === category) && `${r.name} ${r.nameEn} ${r.id} ${r.components.map((p) => p.name + " " + p.nameOriginal).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase())), [query, category]);
  function choose(id) { setRecordId(id); setPartId(""); setNotice(null); window.location.hash = "data?" + new URLSearchParams({ view: "heritage", record: id }); }
  function add(ids) {
    setBusy(true);
    try {
      const result = onLoadHeritage(ids);
      setNotice({ message: `已加入 ${result.added} 个组成点${result.existing ? `，${result.existing} 个同 ID 记录已保留` : ""}。${result.conflicts.length ? `${result.conflicts.length} 个同 ID、不同坐标的记录需要核对，未被覆盖。` : "可在项目地图、遗址档案和公众共建中使用。"}` });
    } catch (error) { setNotice({ error: true, message: error.message }); }
    finally { setBusy(false); }
  }
  return <section className="open-heritage-library" aria-label="UNESCO 开放遗产库">
    <div className="heritage-library-heading"><div><span className="eyebrow">OPEN HERITAGE COLLECTION</span><h2>从真实遗产，开始新的研究</h2><p>浏览名录、核对组成部分，将有来源的记录带入项目。</p></div><button className="button primary" disabled={busy} onClick={() => add(starterComponentIds)}><Plus size={16} />载入考古专题 · {starterComponentIds.length} 处</button></div>
    <div className="heritage-data-strip"><span><BookOpen size={17} /><strong>{source.recordCount}</strong> 个遗产项目</span><span><MapPin size={17} /><strong>{source.componentCount}</strong> 个组成部分</span><span>UNESCO DataHub <a href={source.datasetUrl} target="_blank" rel="noreferrer">{source.license} <ExternalLink size={11} /></a></span><span>资料更新 {date(source.sourceModifiedAt)}<small>本地快照 {date(source.retrievedAt)}</small></span></div>
    <div className="heritage-photo-picks" aria-label="实拍影像专题">{openHeritagePhotos.map((p) => { const item = openHeritageRecords.find((r) => r.id === p.propertyId); return <button key={p.propertyId} className={record.id === p.propertyId ? "selected" : ""} onClick={() => choose(p.propertyId)}><img src={p.url} alt={p.description} /><span><strong>{item.name}</strong><small>实拍影像 · {p.author} · {p.license}</small></span><ChevronRight size={16} /></button>; })}</div>
    {notice && <div className={`notice ${notice.error ? "error" : "success"}`} role={notice.error ? "alert" : "status"}><Database size={16} />{notice.message}</div>}
    <div className="heritage-library-grid"><aside className="heritage-catalog" aria-label="遗产项目检索"><div className="heritage-catalog-tools"><label className="search-field"><Search size={15} /><input aria-label="搜索开放遗产" placeholder="搜索名称、组成部分或编号" value={query} onChange={(e) => setQuery(e.target.value)} /></label><select aria-label="开放遗产类别" value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">全部类别</option>{["Cultural", "Natural", "Mixed"].map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}</select><span className="muted">{filtered.length} 个项目</span></div><div className="heritage-record-list">{filtered.map((r) => <button key={r.id} aria-pressed={r.id === record.id} className={r.id === record.id ? "selected" : ""} onClick={() => choose(r.id)}><span className="heritage-record-code">{r.id}</span><span><strong>{r.name}</strong><small>{r.inscribedYear} 年列入 · {r.components.length} 个组成部分</small></span><ChevronRight size={13} /></button>)}{!filtered.length && <p className="empty-inline">没有匹配的遗产项目</p>}</div></aside>
      <article className="heritage-record-detail" aria-label="开放遗产详情"><div className="heritage-record-title"><div><span className="badge green">{categoryName(record.category)}</span><h2>{record.name}</h2><p>{record.nameEn}</p></div><button className="button primary" disabled={busy || !sites.length || allAdded} onClick={() => add(sites.map((s) => s.id))}>{allAdded ? <Check size={15} /> : <Plus size={15} />}{allAdded ? "已加入项目" : `加入本遗产 · ${sites.length} 处`}</button></div>
        <dl className="heritage-facts"><div><dt>列入年份</dt><dd>{record.inscribedYear}<small>名录年份</small></dd></div><div><dt>评定标准</dt><dd>{record.criteria || "未提供"}</dd></div><div><dt>名录遗产区总面积</dt><dd>{record.areaHectares == null ? "未提供" : record.areaHectares.toLocaleString("zh-CN")}<small>{record.areaHectares == null ? "" : "公顷 · 整个项目"}</small></dd></div></dl>
        <div className={`heritage-record-media ${photo ? "with-photo" : ""}`}><div className="heritage-component-map" aria-label="名录组成部分位置">{sites.length ? <HeritageMap key={record.id} sites={sites} selectedSite={selected} layers={POINTS} onSelectSite={setPartId} /> : <p className="empty-inline">来源未提供可用坐标</p>}<span className="heritage-map-caption">组成部分参考点 · 原始 WGS84</span></div>{photo && <figure className="heritage-documentary-photo"><a href={photo.url} target="_blank" rel="noreferrer"><img src={photo.url} alt={photo.description} /></a><figcaption>{photo.description}<a href={photo.sourceUrl} target="_blank" rel="noreferrer">{photo.author} · {photo.license} <ExternalLink size={11} /></a><small>{photo.capturedOn ? `拍摄：${photo.capturedOn}` : "来源未注明拍摄日期"} · 遗产现场影像</small></figcaption></figure>}</div>
        <section className="heritage-component-section"><div className="section-heading"><h3>组成部分 <span className="count-tag">{record.components.length}</span></h3><span className="muted">选择记录定位地图</span></div>{record.transboundary && <p className="heritage-context-note">跨国遗产：{record.countries.join(" / ")}。以下保留整个项目的组成部分，包含中国境外点位。</p>}<div className="heritage-component-list">{record.components.map((part) => { const site = sites.find((s) => s.id === part.id); return <button key={part.id} className={part.id === selected?.id ? "selected" : ""} aria-pressed={part.id === selected?.id} disabled={!site} onClick={() => setPartId(part.id)}><MapPin size={15} /><span><strong>{record.components.length === 1 ? record.name : part.name}</strong><small>{part.ref} · {part.hasPosition ? `${part.lng}° E / ${part.lat}° N` : "来源未提供有效坐标"}</small></span>{site && matches(site) && <span className="badge green">已加入</span>}</button>; })}</div>{selected && <div className="heritage-component-actions"><button className="button" disabled={busy || matches(selected)} onClick={() => add([selected.id])}><Plus size={14} />加入当前组成点</button><button className="text-button" disabled={!matches(selected)} onClick={() => onViewSite(selected.id)}>在项目地图查看 <ChevronRight size={14} /></button></div>}<p className="heritage-context-note">来源提供的是名录组成部分参考位置，未提供测绘精度。多地点项目的汇总中心未作为遗址点位载入；点位不表示保护边界。列入年份也不表示遗址建造年代。</p></section>
        <section className="heritage-record-summary"><h3>遗产概述</h3><p>{record.summary || "数据集未提供概述，请查看原始档案。"}</p></section>
        <details className="heritage-record-provenance"><summary><FileText size={15} />来源、许可与数据快照</summary><dl><div><dt>发布机构</dt><dd>{source.attribution}</dd></div><div><dt>名录编号 / 组成数量</dt><dd>{record.id} / {record.declaredComponentCount ?? "未提供"}（源记录）；{record.components.length} 条组成记录</dd></div><div><dt>数据许可</dt><dd><a href={source.licenseUrl} target="_blank" rel="noreferrer">{source.license}</a> · 本库进行了字段整理、筛选及部分中文名称翻译；原始响应保留。</dd></div><div><dt>原始响应 SHA-256</dt><dd><code>{source.rawSha256}</code></dd></div><div><dt>更新 / 获取时间（UTC）</dt><dd>{source.sourceModifiedAt}<br />{source.retrievedAt}</dd></div></dl><p className="heritage-context-note">数据为已下载的名录快照。照片各自许可与数据许可分别列出；保护状况以发布机构的原始档案为准。</p></details>
        <div className="heritage-record-links"><a href={record.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} />UNESCO 原始档案</a><a href={source.datasetUrl} target="_blank" rel="noreferrer"><Database size={14} />数据集与许可</a><a href={source.rawUrl} download><Download size={14} />原始数据快照</a><button className="text-button" onClick={() => download(`UNESCO-${record.id}-组成部分.geojson`, { ...asGeoJson("sites", sites), attribution: source.attribution, license: source.license, license_url: source.licenseUrl }, "application/geo+json")}><Download size={14} />导出本遗产 GeoJSON</button></div>
      </article></div>
  </section>;
}
