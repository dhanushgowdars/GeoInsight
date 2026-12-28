import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLES, checkFile, detectServer, exportDataset, measureFile, openSample, reopen } from './data';
import { kindOf, nameOf, shapeOf } from './geo';

// A separate key, so the prototypes never touch the application's saved list.
const RECENT = 'geoinsight:v4-prototype:recent';
const EMPTY = [];
const readRecent = () => { try { return JSON.parse(localStorage.getItem(RECENT) || '[]'); } catch { return []; } };

const GEOMETRY_LABEL = { polygon: 'Areas', line: 'Lines', point: 'Points', unsupported: 'Other' };
export const layerOf = item => item.status === 'FAILED' ? 'Not measured' : item.properties?.kind ? String(item.properties.kind) : GEOMETRY_LABEL[kindOf(item.geometry_type)];

const sorters = {
  id: item => item.index,
  name: item => nameOf(item).toLowerCase(),
  layer: item => layerOf(item),
  planar: item => item.measurement?.value,
  geodesic: item => item.geodesic_measurement?.value,
  difference: item => item.geodesic_measurement?.difference,
  percent: item => item.geodesic_measurement?.relative_difference_percent,
};

export function useWorkspace() {
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const [live, setLive] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [hidden, setHidden] = useState(() => new Set());
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState({ key: 'id', dir: 1 });
  const [recent, setRecent] = useState(readRecent);
  const request = useRef(null);

  const run = useCallback(async work => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy('Preparing'); setError('');
    try {
      const bundle = await work({ signal: controller.signal, onStage: stage => request.current === controller && setBusy(stage) });
      if (request.current !== controller) return;
      setDataset(bundle);
      setSelectedId(null); setHoveredId(null); setHidden(new Set()); setQuery(''); setFilter('all'); setSort({ key: 'id', dir: 1 });
      const entry = { id: bundle.metadata.id, key: bundle.key, filename: bundle.metadata.filename, features: bundle.metadata.feature_count, live: bundle.live };
      setRecent(list => {
        const next = [entry, ...list.filter(item => item.filename !== entry.filename || item.live !== entry.live)].slice(0, 5);
        try { localStorage.setItem(RECENT, JSON.stringify(next)); } catch { /* storage can be disabled */ }
        return next;
      });
    } catch (exception) {
      if (request.current === controller && exception.name !== 'AbortError') setError(exception.message);
    } finally {
      if (request.current === controller) setBusy('');
    }
  }, []);

  const sample = useCallback(key => run(options => openSample(key, { ...options, live })), [run, live]);
  const upload = useCallback(file => {
    if (!file) return;
    const problem = checkFile(file);
    if (problem) { setError(problem); return; }
    run(options => measureFile(file, { ...options, live }));
  }, [run, live]);
  const openRecent = useCallback(entry => entry.live && live ? run(options => reopen(entry.id, options)) : entry.key ? sample(entry.key) : setError('That result needs the measurement server, which is not connected.'), [run, live, sample]);
  const close = useCallback(() => { request.current?.abort(); setBusy(''); setError(''); setDataset(null); setSelectedId(null); setHoveredId(null); }, []);

  useEffect(() => {
    let alive = true;
    detectServer().then(found => {
      if (!alive) return;
      const useLive = found && params.get('data') !== 'recorded';
      setLive(useLive);
      if (params.get('state') !== 'empty') {
        const key = SAMPLES.some(item => item.key === params.get('file')) ? params.get('file') : 'survey';
        run(options => openSample(key, { ...options, live: useLive }));
      }
    });
    return () => { alive = false; request.current?.abort(); };
  }, [params, run]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 3600);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const key = event => { if (event.key === 'Escape' && !event.defaultPrevented && !event.target.closest?.('input, select')) { setError(''); setSelectedId(null); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const items = dataset?.measurements?.measurements ?? EMPTY;
  const layers = useMemo(() => {
    const found = new Map();
    items.forEach(item => {
      const name = layerOf(item);
      if (!found.has(name)) found.set(name, { name, geometry: kindOf(shapeOf(item)?.type || item.geometry_type), count: 0 });
      found.get(name).count += 1;
    });
    return [...found.values()];
  }, [items]);
  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    const list = items.filter(item => (filter === 'all' || layerOf(item) === filter) && !hidden.has(layerOf(item))
      && (!text || `${item.id} ${item.geometry_type} ${JSON.stringify(item.properties)}`.toLowerCase().includes(text)));
    const read = sorters[sort.key];
    return [...list].sort((a, b) => {
      const x = read(a), y = read(b);
      if (x == null || y == null) return (x == null) - (y == null) || a.index - b.index;
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir || a.index - b.index;
    });
  }, [items, filter, hidden, query, sort]);

  const selected = items.find(item => item.id === selectedId) || null;
  // A row that a filter hides must not stay in the inspector.
  const visibleSelected = selected && rows.includes(selected) ? selected : null;
  const step = useCallback(delta => {
    if (!rows.length) return;
    const at = rows.findIndex(item => item.id === selectedId);
    setSelectedId(rows[at < 0 ? (delta > 0 ? 0 : rows.length - 1) : (at + delta + rows.length) % rows.length].id);
  }, [rows, selectedId]);
  const toggleLayer = useCallback(name => setHidden(set => { const next = new Set(set); if (!next.delete(name)) next.add(name); return next; }), []);
  const sortBy = useCallback(key => setSort(now => now.key === key ? { key, dir: -now.dir } : { key, dir: key === 'planar' || key === 'geodesic' ? -1 : 1 }), []);
  const download = useCallback(async key => {
    try { setNotice(`${await exportDataset(dataset, key)} downloaded`); } catch (exception) { setError(exception.message); }
  }, [dataset]);

  return { live, dataset, items, layers, rows, busy, error, setError, notice, setNotice, selected: visibleSelected, select: setSelectedId, hoveredId, hover: setHoveredId, hidden, toggleLayer, query, setQuery, filter, setFilter, sort, sortBy, step, recent, sample, upload, openRecent, close, download };
}
