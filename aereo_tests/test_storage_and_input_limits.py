from __future__ import annotations

from fastapi.testclient import TestClient

from aereo.api import create_app

LINE = (b'{"type":"Feature","properties":{"note":"%s"},'
        b'"geometry":{"type":"LineString","coordinates":[[0,0],[0,1]]}}')


def upload(client, name, body):
    return client.post('/api/files/', files={'file': (name, body)})


def test_results_survive_an_application_restart(tmp_path):
    url = f'sqlite:///{tmp_path / "persist.sqlite3"}'
    with TestClient(create_app(url)) as client:
        created = upload(client, 'line.geojson', LINE % b'kept')
        assert created.status_code == 201
        path = created.json()['measurements_url']
        before = client.get(path).json()

    with TestClient(create_app(url)) as client:
        assert client.get(path).json() == before


def test_storage_health_names_backend_without_exposing_location(tmp_path):
    with TestClient(create_app(f'sqlite:///{tmp_path / "storage.sqlite3"}')) as client:
        response = client.get('/health/storage')

    assert response.json() == {
        'status': 'healthy',
        'storage': {'backend': 'sqlite', 'persistence': 'local-file'},
    }
    assert str(tmp_path) not in response.text


def test_unpaired_surrogate_is_rejected_instead_of_breaking_later_reads(tmp_path):
    with TestClient(create_app(f'sqlite:///{tmp_path / "s.sqlite3"}')) as client:
        rejected = upload(client, 'bad.geojson', LINE % b'\\ud800')
        paired = upload(client, 'good.geojson', LINE % b'\\ud83d\\ude00')

        assert rejected.status_code == 422
        assert 'surrogate' in rejected.json()['detail']
        assert paired.status_code == 201
        assert client.get(paired.json()['measurements_url']).status_code == 200


def test_long_filename_is_truncated_and_keeps_its_extension(tmp_path):
    with TestClient(create_app(f'sqlite:///{tmp_path / "f.sqlite3"}')) as client:
        response = upload(client, 'n' * 300 + '.geojson', LINE % b'x')

    assert response.status_code == 201
    assert len(response.json()['filename']) == 255
    assert response.json()['filename'].endswith('.geojson')
