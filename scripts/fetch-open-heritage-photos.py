"""Retrieve the three curated, independently licensed documentary photographs.
Python 3 standard library; no image synthesis or additional image edits.
"""
import hashlib
import html
import json
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SELECTED = [('1592', 'liangzhu', 'File:Liangzhu Archaeological Site, 2021-10-07 05.jpg'), ('1003', 'longmen', 'File:27333-Luoyang, Longmen Grottoes.jpg'), ('1039', 'yungang', 'File:Yungang Grottoes 03.2025. 2.jpg')]
OUT = ROOT / 'public/data/heritage-photos'

def retrieve(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'HeritageAtlas/1.0 (licensed heritage research media; attribution retained)'})
    with urllib.request.urlopen(req, timeout=60) as response:
        raw = response.read(12 * 1024 * 1024 + 1)
        if len(raw) > 12 * 1024 * 1024:
            raise ValueError('Image or metadata exceeds the download limit')
        return raw

def main():
    query = {'action': 'query', 'format': 'json', 'titles': '|'.join(title for _, _, title in SELECTED), 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size', 'iiurlwidth': 1280}
    url = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(query)
    raw = retrieve(url)
    pages = json.loads(raw)['query']['pages']
    photos = []
    images = []
    for property_id, key, title in SELECTED:
        page = next(p for p in pages.values() if p['title'] == title)
        im = page['imageinfo'][0]
        def field(name):
            return html.unescape(re.sub(r'<[^>]*>', '', im['extmetadata'].get(name, {}).get('value', ''))).strip()
        if field('LicenseShortName') not in ['CC0', 'CC BY 2.0', 'CC BY-SA 4.0']:
            raise ValueError('Photo license changed; review before distribution')
        if not urllib.parse.urlparse(im['thumburl']).hostname.endswith('wikimedia.org'):
            raise ValueError('Unexpected image host')
        image = retrieve(im['thumburl'])
        if not image.startswith(b'\xff\xd8'):
            raise ValueError('Expected a JPEG photograph')
        images.append((key + '.jpg', image))
        photos.append({'propertyId': property_id, 'title': title[5:], 'url': '/data/heritage-photos/' + key + '.jpg', 'sourceUrl': im['descriptionurl'], 'downloadUrl': im['thumburl'], 'originalUrl': im['url'], 'author': field('Artist'), 'license': field('LicenseShortName'), 'licenseUrl': field('LicenseUrl'), 'capturedOn': field('DateTimeOriginal'), 'description': field('ImageDescription'), 'sha256': hashlib.sha256(image).hexdigest(), 'bytes': len(image), 'width': im['thumbwidth'], 'height': im['thumbheight'], 'retrievedAt': datetime.now(timezone.utc).isoformat(), 'changes': 'Wikimedia-generated 1280px thumbnail; no additional edits', 'role': 'Documentary site-context photograph, not a reconstruction or a view calibrated to the listed coordinates.'})
    OUT.mkdir(parents=True, exist_ok=True)
    for name, image in images:
        (OUT/name).write_bytes(image)
    (OUT/'source-response.json').write_bytes(raw)
    (OUT/'sources.json').write_bytes(json.dumps(photos, ensure_ascii=False, indent=2).encode('utf8'))
    (ROOT/'src/openHeritagePhotos.json').write_bytes(json.dumps(photos, ensure_ascii=False, indent=2).encode('utf8'))
    print('Published', len(photos), 'licensed documentary photographs with original attribution.')

if __name__ == '__main__':
    main()
