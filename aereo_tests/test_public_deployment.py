"""Website and API on separate addresses: origins, body limits, shared rate limit, retention and isolation."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from aereo.api import create_app
from .test_engine import KML

SITE = 'https://geoinsight-app.vercel.app'
ROOT = Path(__file__).resolve().parents[1]


def upload(client, name='example.kml', body=KML, **kwargs):
    return client.post('/api/files/', files={'file': (name, body, 'application/octet-stream')}, **kwargs)


@pytest.fixture
def url(tmp_path):
    return f'sqlite:///{tmp_path / "public.db"}'


def test_only_the_configured_website_may_read_answers(monkeypatch, url):
    monkeypatch.setenv('AEREO_ALLOWED_ORIGINS', f'{SITE}/')
    monkeypatch.setenv('AEREO_UPLOAD_REQUESTS_PER_WINDOW', '1')
    with TestClient(create_app(url)) as client:
        assert client.get('/health', headers={'Origin': SITE}).headers['access-control-allow-origin'] == SITE
        assert 'access-control-allow-origin' not in client.get('/health', headers={'Origin': 'https://other.example'}).headers
        ask = {'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type'}
        assert client.options('/api/analysis/compare', headers={'Origin': SITE, **ask}).status_code == 200
        assert client.options('/api/analysis/compare', headers={'Origin': 'https://other.example', **ask}).status_code == 400
        # Refusals are readable too, with the time to wait.
        assert upload(client, headers={'Origin': SITE}).status_code == 201
        refused = upload(client, headers={'Origin': SITE})
        assert refused.status_code == 429
        assert refused.headers['access-control-allow-origin'] == SITE
        assert 'retry-after' in refused.headers['access-control-expose-headers'].lower()
        large = client.post('/api/files/', headers={'Origin': SITE}, content=b'x' * (12 * 1024 * 1024))
        assert (large.status_code, large.headers['access-control-allow-origin']) == (413, SITE)


def test_no_website_is_allowed_by_default(url):
    with TestClient(create_app(url)) as client:
        assert not any(name.startswith('access-control') for name in client.get('/health', headers={'Origin': SITE}).headers)


@pytest.mark.parametrize('value', ['*', 'geoinsight-app.vercel.app', 'https://*.vercel.app', f'{SITE}/geospatial', 'ftp://example.org'])
def test_unsafe_or_unclear_origins_stop_the_start(monkeypatch, url, value):
    monkeypatch.setenv('AEREO_ALLOWED_ORIGINS', value)
    with pytest.raises(ValueError, match='AEREO_ALLOWED_ORIGINS'):
        create_app(url)


def test_oversized_body_is_refused_before_it_is_read(url):
    sent = 0

    def endless():
        nonlocal sent
        yield b'--b\r\nContent-Disposition: form-data; name="file"; filename="a.kml"\r\n\r\n'
        while sent < 60:
            sent += 1
            yield b'x' * 1024 * 1024

    with TestClient(create_app(url)) as client:
        # Without a declared length, the bytes are counted.
        response = client.post('/api/files/', content=endless(), headers={'Content-Type': 'multipart/form-data; boundary=b'})
        assert response.status_code == 413
        assert response.json() == {'detail': 'Upload must be nonempty and <= 10 MiB'}
        # A file of exactly 10 MiB still reaches the reader, which says what is wrong with it.
        assert upload(client, 'full.geojson', b' ' * (10 * 1024 * 1024)).status_code == 422
        assert upload(client, 'over.geojson', b' ' * (10 * 1024 * 1024 + 1)).status_code == 413
        assert client.post('/api/analysis/compare', content=b'{' + b' ' * 70000).status_code == 413
        assert upload(client).status_code == 201


def test_body_limit_stops_reading():
    """The guard asks for no more of the body once the limit is passed."""
    import asyncio
    from aereo.request_guard import RequestGuardMiddleware
    asked, answers = 0, []

    async def app(scope, receive, send):
        while (await receive()).get('more_body'):
            pass

    async def receive():
        nonlocal asked
        asked += 1
        return {'type': 'http.request', 'body': b'x' * 400, 'more_body': True}

    async def send(message):
        answers.append(message)

    scope = {'type': 'http', 'method': 'POST', 'path': '/api/files/', 'headers': [(b'content-length', b'10')]}
    asyncio.run(RequestGuardMiddleware(app, upload_bytes=1000)(scope, receive, send))
    assert (asked, answers[0]['status']) == (3, 413)


def test_shared_limit_counts_all_callers_together(monkeypatch, url):
    monkeypatch.setenv('AEREO_UPLOAD_LIMIT_SHARED', '1')
    monkeypatch.setenv('AEREO_UPLOAD_REQUESTS_PER_WINDOW', '2')
    app = create_app(url)
    with TestClient(app, client=('198.51.100.10', 1)) as first:
        assert upload(first).status_code == 201
    with TestClient(app, client=('198.51.100.11', 1)) as second:
        assert upload(second, headers={'X-Forwarded-For': '203.0.113.1'}).status_code == 201
        assert upload(second, headers={'X-Forwarded-For': '203.0.113.2'}).status_code == 429


def test_results_are_kept_without_retention_settings(url):
    with TestClient(create_app(url)) as client:
        ids = [upload(client).json()['id'] for _ in range(5)]
        assert all(client.get(f'/api/files/{item}/').status_code == 200 for item in ids)


def test_oldest_results_are_deleted_by_number(monkeypatch, url):
    monkeypatch.setenv('AEREO_RESULT_MAX_COUNT', '3')
    with TestClient(create_app(url)) as client:
        ids = [upload(client).json()['id'] for _ in range(5)]
        assert [client.get(f'/api/files/{item}/').status_code for item in ids] == [404, 404, 200, 200, 200]


def test_results_expire_by_age_even_without_a_new_upload(monkeypatch, url):
    monkeypatch.setenv('AEREO_RESULT_MAX_AGE_HOURS', '6')
    engine = create_engine(url)
    with TestClient(create_app(url)) as client:
        old, young = upload(client).json()['id'], upload(client).json()['id']
        with engine.begin() as db:
            for item, hours in ((old, 7), (young, 5)):
                when = (datetime.now(timezone.utc) - timedelta(hours=hours)).strftime('%Y-%m-%d %H:%M:%S.%f')
                db.execute(text('UPDATE aereo_geospatial_files SET created_at=:when WHERE id=:id'), {'when': when, 'id': item})
        assert client.get(f'/api/files/{old}/').status_code == 404
        assert client.post('/api/analysis/topology', json={'file_id': old}).status_code == 404
        assert client.get(f'/api/files/{young}/').status_code == 200
        upload(client)
        with engine.connect() as db:
            left = {row[0] for row in db.execute(text('SELECT id FROM aereo_geospatial_files'))}
        assert old not in left and young in left


def test_database_size_is_bounded_and_the_newest_result_stays(monkeypatch, url):
    monkeypatch.setenv('AEREO_RESULT_MAX_MEGABYTES', '1')
    body = json.dumps({'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'properties': {'note': 'n' * 400_000}, 'geometry': {'type': 'Point', 'coordinates': [76, 12]}}]})
    with TestClient(create_app(url)) as client:
        ids = [upload(client, 'big.geojson', body.encode()).json()['id'] for _ in range(6)]
        states = [client.get(f'/api/files/{item}/').status_code for item in ids]
    assert states[-1] == 200 and states[0] == 404 and states.count(200) <= 2


def test_failed_cleanup_does_not_lose_the_upload(monkeypatch, url):
    monkeypatch.setattr('aereo.retention.ResultRetention.clean', lambda *_: (_ for _ in ()).throw(RuntimeError('locked')))
    with TestClient(create_app(url)) as client:
        response = upload(client)
        assert response.status_code == 201
        assert client.get(response.json()['file_url']).status_code == 200


def test_visitors_cannot_find_results_of_others(url):
    app = create_app(url)
    with TestClient(app) as client:
        first, second = upload(client).json()['id'], upload(client).json()['id']
        # Random 122-bit IDs, and no route that names or lists them.
        assert first != second and all(re.fullmatch('[0-9a-f]{12}4[0-9a-f]{3}[89ab][0-9a-f]{15}', item) for item in (first, second))
        assert client.get('/api/files/').status_code == 405
        for path in ('/health', '/health/storage', '/openapi.json', f'/api/files/{first}/'):
            assert second not in client.get(path).text
        reading = [path for path, methods in app.openapi()['paths'].items() if 'get' in methods]
        assert all('{file_id}' in path for path in reading if path.startswith('/api/')) and len(reading) == 10
        for guess in (first[:-1], first[:-1] + ('0' if first[-1] != '0' else '1'), '%', '_' * 32, '*'):
            assert client.get(f'/api/files/{guess}/').status_code == 404


def test_shared_caches_never_store_results(url):
    with TestClient(create_app(url)) as client:
        item = upload(client).json()['id']
        for part in ('', 'measurements/', 'quality/', 'summary/', 'geojson/', 'verification-report/', 'verification-report.pdf', 'export/?format=csv'):
            assert re.search('no-store|private', client.get(f'/api/files/{item}/{part}').headers['cache-control']), part
        assert client.post('/api/analysis/topology', json={'file_id': item}).headers['cache-control'] == 'no-store'


def test_large_answers_are_compressed_and_unchanged(url):
    body = (ROOT / 'frontend/public/samples/nugu-command-area.geojson').read_bytes()
    with TestClient(create_app(url)) as client:
        item = upload(client, 'nugu.geojson', body).json()['id']
        packed = client.get(f'/api/files/{item}/measurements/')
        plain = client.get(f'/api/files/{item}/measurements/', headers={'Accept-Encoding': 'identity'})
        assert packed.headers['content-encoding'] == 'gzip' and 'content-encoding' not in plain.headers
        assert packed.content == plain.content and packed.headers['etag'] == plain.headers['etag']
        assert client.get(f'/api/files/{item}/measurements/', headers={'If-None-Match': plain.headers['etag']}).status_code == 304


def test_vercel_serves_the_same_page_addresses_as_production():
    config = json.loads((ROOT / 'frontend/vercel.json').read_text())
    source = (ROOT / 'aereo/production.py').read_text()
    pages = set(re.findall(r'"(geospatial(?:/\w+)?)"', source.split('if web_path in {')[1].split('}')[0]))
    named = config['rewrites'][1]['source']
    options = re.fullmatch(r'/geospatial/:page\(([\w|]+)\)', named).group(1).split('|')
    assert {'geospatial', *(f'geospatial/{name}' for name in options)} == pages and len(pages) == 7
    assert config['rewrites'][0]['source'] == '/geospatial'
    assert all(rule['destination'] == '/index.html' for rule in config['rewrites'])
