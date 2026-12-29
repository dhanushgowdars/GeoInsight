"""The results that the public website shows while its server sleeps are what this server calculates."""
from __future__ import annotations

import importlib.util
import json
from pathlib import Path
import re

import pytest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('make_saved_results', ROOT / 'frontend/tools/make_saved_results.py')
maker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(maker)


@pytest.fixture(scope='module')
def calculated():
    return maker.build()


def same(saved, now, where):
    """Everything is equal, apart from the last digits of numbers.

    Geodesic values depend on the processor: the C library has several versions of sine and cosine, and with the same
    packages an area came out up to 0.0001 m2 different on another machine. They may differ by 0.001 (m2, m or %).
    """
    if isinstance(now, float) or isinstance(saved, float):
        assert saved == pytest.approx(now, rel=1e-9, abs=1e-3 if '.geodesic_' in where else 1e-6), where
        return
    assert type(saved) is type(now), where
    if isinstance(now, dict):
        assert saved.keys() == now.keys(), where
        for key in now:
            same(saved[key], now[key], f'{where}.{key}')
    elif isinstance(now, list):
        assert len(saved) == len(now), where
        for index, value in enumerate(now):
            same(saved[index], value, f'{where}[{index}]')
    else:
        assert saved == now, where


@pytest.mark.parametrize('name', maker.EXAMPLES)
def test_saved_result_equals_a_new_calculation(calculated, name):
    saved = json.loads((maker.SAVED / f'{name}.json').read_text(encoding='utf-8'))
    same(saved, calculated[name], name)


def test_every_example_of_the_pages_has_a_saved_result():
    service = (ROOT / 'frontend/src/services/geospatialService.js').read_text()
    pairs = re.findall(r"id: '(\w+)',\s+name: '[^']+',\s+file: '([^']+)'", service)
    assert {f'measure-{key}': {'file': file} for key, file in pairs} == {k: v for k, v in maker.EXAMPLES.items() if k.startswith('measure-')}
    examples = (ROOT / 'frontend/src/relief/analysis/examples.js').read_text()
    for tool in ('quality', 'compare', 'topology', 'routes'):
        block = examples.split(f'  {tool}: {{')[1].split('note:')[0]
        assert dict(re.findall(r"role: '(\w+)', name: '([^']+)'", block)) == maker.EXAMPLES[tool]
    assert {path.stem for path in maker.SAVED.glob('*.json')} == set(maker.EXAMPLES)
