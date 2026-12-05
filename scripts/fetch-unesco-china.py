"""Download UNESCO DataHub's openly licensed China subset, preserving evidence.

Run with Python 3 (standard library only). Re-running requires --refresh so a
reviewed snapshot is never silently replaced. Photographs have separate rights.
"""
import argparse
import hashlib
import html
import json
import math
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/data/unesco-china'
BASE = 'https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001'
FIELDS = 'id_no,name_zh,name_en,short_description_zh,short_description_en,date_inscribed,secondary_dates,danger,date_end,area_hectares,criteria_txt,category,states_names,iso_codes,transboundary,components_list,components_count,geo_point_2d,coordinates'
QUERY = BASE + '/records?' + urllib.parse.urlencode({'select': FIELDS, 'where': "iso_codes='CN'", 'limit': 100, 'order_by': 'date_inscribed,id_no'})
TRANSLATIONS = {
    '439-001': '北京故宫', '439-002': '沈阳故宫', '441-001': '秦始皇陵', '441-002': '兵马俑坑',
    '1442-001': '汉长安城未央宫遗址', '1442-002': '汉魏洛阳城遗址', '1442-003': '唐长安城大明宫遗址',
    '1442-004': '隋唐洛阳城定鼎门遗址', '1442-030': '大雁塔', '1442-031': '小雁塔',
    '1442-032': '兴教寺塔', '1442-033': '张骞墓',
    '1592-001': '瑶山遗址区', '1592-002': '谷口高坝区', '1592-003': '平原低坝—山前长堤区', '1592-004': '城址区',
}
NAMES = {'1039': '云冈石窟', '1111': '红河哈尼梯田文化景观', '1414': '新疆天山', '1442': '丝绸之路：长安—天山廊道的路网', '1443': '大运河', '1540': '青海可可西里', '1541': '鼓浪屿：历史国际社区'}

def sha(value):
    return hashlib.sha256(value).hexdigest()

def text(value):
    return html.unescape(re.sub(r'<[^>]*>', '', str(value or ''))).strip()

def position(lng, lat):
    return all(isinstance(v, (float, int)) and not isinstance(v, bool) and math.isfinite(v) for v in [lng, lat]) and -180 <= lng <= 180 and -90 <= lat <= 90

def retrieve(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'HeritageAtlas/1.0 (open heritage data; provenance retained)'})
    with urllib.request.urlopen(req, timeout=60) as response:
        if response.status != 200:
            raise ValueError('Source request failed')
        return response.read()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--refresh', action='store_true')
    args = parser.parse_args()
    if OUT.exists() and not args.refresh:
        raise SystemExit('Snapshot exists; explicitly use --refresh after reviewing source changes.')
    raw = retrieve(QUERY)
    meta_raw = retrieve(BASE)
    response = json.loads(raw)
    meta = json.loads(meta_raw)['metas']['default']
    if meta.get('license') != 'CC BY-SA 4.0' or meta.get('publisher') != 'UNESCO':
        raise ValueError('Source license or publisher changed; review before redistribution.')
    if not response.get('results') or response['total_count'] != len(response['results']):
        raise ValueError('Incomplete subset; paginate before publishing.')
    records = []
    for row in response['results']:
        if 'CN' not in row['iso_codes']:
            raise ValueError('Unexpected country filter result')
        source_id = str(row['id_no'])
        components = []
        for part in json.loads(row.get('components_list') or '[]'):
            ref = str(part['ref'])
            if not re.fullmatch(r'\d+(?:bis|ter|rev)?(?:-\d+)?', ref):
                raise ValueError('Unexpected component identifier')
            lng, lat = part.get('longitude'), part.get('latitude')
            valid = position(lng, lat)
            components.append({'id': 'whc-' + ref, 'ref': ref, 'name': TRANSLATIONS.get(ref) or text(part['name']), 'nameOriginal': text(part['name']), 'lng': lng if valid else None, 'lat': lat if valid else None, 'hasPosition': valid})
        if len({part['id'] for part in components}) != len(components):
            raise ValueError('Duplicate component identifier')
        summary = text(row.get('short_description_zh')) or text(row.get('short_description_en'))
        area = row.get('area_hectares')
        records.append({'id': source_id, 'name': NAMES.get(source_id) or text(row.get('name_zh')) or text(row['name_en']), 'nameOriginalZh': row.get('name_zh'), 'nameEn': text(row['name_en']), 'summary': summary, 'summaryLanguage': 'zh' if row.get('short_description_zh') else 'en', 'category': row['category'], 'inscribedYear': int(row['date_inscribed']), 'secondaryDates': text(row.get('secondary_dates')), 'criteria': text(row.get('criteria_txt')), 'areaHectares': area if isinstance(area, (float, int)) and math.isfinite(area) and area >= 0 else None, 'inDanger': row.get('danger') == 'true', 'countries': row['states_names'], 'isoCodes': row['iso_codes'], 'transboundary': row.get('transboundary') == 'true', 'declaredComponentCount': row.get('components_count'), 'components': components, 'sourceUrl': 'https://whc.unesco.org/en/list/' + source_id + '/', 'aggregatePoint': row.get('geo_point_2d')})
    stamp = datetime.now(timezone.utc).isoformat()
    source = {'schema': 1, 'id': 'unesco-whc001-china', 'publisher': 'UNESCO', 'dataset': 'whc001', 'title': '中国世界遗产项目与组成部分', 'datasetUrl': 'https://data.unesco.org/explore/dataset/whc001/information/', 'requestUrl': QUERY, 'metadataUrl': BASE, 'license': meta['license'], 'licenseUrl': meta['license_url'], 'attribution': 'UNESCO / UNESCO DataHub, World Heritage List (whc001)', 'retrievedAt': stamp, 'sourceModifiedAt': meta.get('modified'), 'sourceDataProcessedAt': meta.get('data_processed'), 'rawUrl': '/data/unesco-china/source-response.json', 'rawSha256': sha(raw), 'metadataSha256': sha(meta_raw), 'recordCount': len(records), 'componentCount': sum(len(r['components']) for r in records), 'changes': 'Filtered CN membership; selected data fields; stripped description HTML; normalized component records; selected Chinese component-name translations. Original text, fields and coordinates retained in source-response.json.', 'coordinateRole': 'Listed component reference points in WGS84; accuracy and survey precision are not supplied. Aggregate property points are retained as source metadata only and are never used as site markers. Multi-country properties contain components outside China.', 'imageRights': 'Data license does not grant rights to UNESCO photographs. Bundled Wikimedia photographs have separate per-image licenses.', 'notSurveyed': True, 'notProtectionBoundaries': True, 'notRealtime': True}
    catalog = {'source': source, 'records': records}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT/'source-response.json').write_bytes(raw)
    (OUT/'source-metadata.json').write_bytes(meta_raw)
    normalized = json.dumps(catalog, ensure_ascii=False, indent=2).encode('utf8')
    (OUT/'catalog.json').write_bytes(normalized)
    manifest = {**source, 'catalogSha256': sha(normalized), 'catalogUrl': '/data/unesco-china/catalog.json'}
    (OUT/'source.json').write_bytes(json.dumps(manifest, ensure_ascii=False, indent=2).encode('utf8'))
    (ROOT/'src/openHeritageCatalog.json').write_bytes(normalized)
    (OUT/'LICENSE.md').write_text('# UNESCO DataHub subset\n\nAttribution: UNESCO / UNESCO DataHub, World Heritage List (whc001).\n\nData and this normalized data adaptation are licensed under Creative Commons Attribution-ShareAlike 4.0 International: https://creativecommons.org/licenses/by-sa/4.0/\n\nSource: https://data.unesco.org/explore/dataset/whc001/information/\n\nChanges: China-membership filter, selected fields, HTML removal, structured components and selected Chinese name translations. Original API response, metadata, query, retrieval time and SHA-256 are included. Images are governed by their individual licenses and are not covered by this data grant.\n', encoding='utf8')
    print('Published', len(records), 'properties and', source['componentCount'], 'source components; SHA-256', source['rawSha256'])

if __name__ == '__main__':
    main()
