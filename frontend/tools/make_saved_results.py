"""Works out the results of the examples once, so that the public website can show them while its server sleeps.

    python frontend/tools/make_saved_results.py          (from the repository root, with the API's packages installed)

The numbers come from the real API. aereo_tests/test_saved_results.py calculates them again and compares.
Run this after a change to an example file, to a calculation, or to the version in frontend/package.json.
"""
from __future__ import annotations

import json
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
SAMPLES = ROOT / 'frontend/public/samples'
SAVED = ROOT / 'frontend/public/saved'
sys.path.insert(0, str(ROOT))

# The same files as EXAMPLE_DATASETS in geospatialService.js and EXAMPLES in relief/analysis/examples.js.
EXAMPLES = {
    'measure-survey': {'file': 'nugu-command-area.geojson'},
    'measure-mixed': {'file': 'mixed.kml'},
    'measure-plot': {'file': 'plot-utm43n.zip'},
    'quality': {'survey': 'examples/village-survey.geojson'},
    'compare': {'baseline': 'examples/reservoir-outline-mapped.geojson', 'current': 'examples/reservoir-outline-illustrative.geojson'},
    'topology': {'survey': 'examples/field-parcels.geojson', 'reference': 'examples/field-site.geojson'},
    'routes': {'route': 'examples/park-roads.geojson', 'zone': 'examples/park-zones.geojson'},
}
ANALYSES = {
    'compare': ('compare', {'baseline_file_id': 'baseline', 'current_file_id': 'current'}),
    'topology': ('topology', {'file_id': 'survey', 'reference_file_id': 'reference'}),
    'routes': ('route-zones', {'route_file_id': 'route', 'zone_file_id': 'zone'}),
}


def build() -> dict[str, dict]:
    from fastapi.testclient import TestClient
    from aereo.api import create_app

    version = json.loads((ROOT / 'frontend/package.json').read_text())['version']
    results = {}

    def ask(response):
        assert response.status_code in (200, 201), response.text
        return response.json()

    with tempfile.TemporaryDirectory() as folder, TestClient(create_app(f'sqlite:///{folder}/saved.db')) as client:
        for name, files in EXAMPLES.items():
            answer, stable = {'version': version, 'files': {}}, {}
            for role, path in files.items():
                source = SAMPLES / path
                item = ask(client.post('/api/files/', files={'file': (source.name, source.read_bytes())}))
                # A saved result has no record on a server. Its ID only has to be the same every time.
                stable[item['id']] = item['sha256'][:32]
                root = f"/api/files/{item['id']}/"
                answer['files'][role] = {
                    'metadata': {**ask(client.get(root)), 'created_at': None},
                    'measurements': ask(client.get(f'{root}measurements/')),
                    'summary': ask(client.get(f'{root}summary/')),
                }
            ids = {role: entry['metadata']['id'] for role, entry in answer['files'].items()}
            if name == 'quality':
                answer['result'] = ask(client.get(f"/api/files/{ids['survey']}/quality/"))
            elif name in ANALYSES:
                kind, body = ANALYSES[name]
                answer['result'] = ask(client.post(f'/api/analysis/{kind}', json={key: ids[role] for key, role in body.items()}))
            text = json.dumps(answer, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
            for old, new in stable.items():
                text = text.replace(old, new)
            results[name] = json.loads(text)
    return results


if __name__ == '__main__':
    SAVED.mkdir(exist_ok=True)
    for name, answer in build().items():
        target = SAVED / f'{name}.json'
        target.write_text(json.dumps(answer, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + '\n', encoding='utf-8')
        print(f'{target.relative_to(ROOT)}  {target.stat().st_size / 1024:.0f} KB')
