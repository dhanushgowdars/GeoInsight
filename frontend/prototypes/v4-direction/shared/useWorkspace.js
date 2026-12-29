import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLES, checkFile, detectServer, exportDataset, measureFile, openSample, reopen } from '../../v4-measure/shared/data';
import { centreOf, kindOf, nameOf, shapeOf } from '../../v4-measure/shared/geo';

// A separate key, so the prototypes never touch the application's saved list.
const RECENT = 'geoinsight:v4-direction:recent';
const readRecent = () => { try { return JSON.parse(localStorage.getItem(RECENT) || '[]'); } catch { return []; } };
const GEOMETRY_LABEL = { polygon: 'Areas', line: 'Lines', point: 'Points', unsupported: 'Other' };

const layerOf = item => item.status === 'FAILED' ? 'Not measured' : item.properties?.kind ? String(item.properties.kind) : GEOMETRY_LABEL[kindOf(item.geometry_type)];

/** Adds display fields to an API measurement. The measurement values are not changed. */
const present = item => {
  const shape = shapeOf(item), centre = centreOf(item) || (shape?.type === 'Point' ? shape.coordinates : null);
  return { ...item, name: nameOf(item), layer: layerOf(item), shape, centre, kind: kindOf(shape?.type || item.geometry_type), percent: item.geodesic_measurement?.relative_difference_percent ?? null, difference: item.geodesic_measurement?.difference ?? null, geodesic: item.geodesic_measurement?.value ?? null, planar: item.measurement?.value ?? null, unit: item.measurement?.unit };
};

export function useWorkspace() {
  const [live, setLive] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [hidden, setHidden] = useState(() => new Set());
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState(readRecent);
  const request = useRef(null);

  const run = useCallback(async (filename, work) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy({ filename, stage: 'Preparing' }); setError('');
    try {
      const bundle = await work({ signal: controller.signal, onStage: stage => request.current === controller && setBusy({ filename, stage }) });
      if (request.current !== controller) return;
      setSelectedId(null); setHoveredId(null); setHidden(new Set()); setQuery('');
      setDataset(bundle);
      const entry = { id: bundle.metadata.id, key: bundle.key, filename: bundle.metadata.filename, features: bundle.metadata.feature_count, live: bundle.live };
      setRecent(list => {
        const next = [entry, ...list.filter(item => item.filename !== entry.filename)].slice(0, 4);
        try { localStorage.setItem(RECENT, JSON.stringify(next)); } catch { /* storage can be disabled */ }
        return next;
      });
    } catch (exception) {
      if (request.current === controller && exception.name !== 'AbortError') setError(exception.message);
    } finally {
      if (request.current === controller) setBusy(null);
    }
  }, []);

  const sample = useCallback(key => run(SAMPLES.find(item => item.key === key).filename, options => openSample(key, { ...options, live })), [run, live]);
  const upload = useCallback(file => {
    if (!file) return;
    const problem = checkFile(file);
    if (problem) { setError(problem); return; }
    run(file.name, options => measureFile(file, { ...options, live }));
  }, [run, live]);
  const openRecent = useCallback(entry => entry.live && live ? run(entry.filename, options => reopen(entry.id, options)) : entry.key ? sample(entry.key) : setError('That result needs the measurement server, which is not connected.'), [run, live, sample]);
  const cancel = useCallback(() => { request.current?.abort(); request.current = null; setBusy(null); }, []);
  const close = useCallback(() => { cancel(); setError(''); setDataset(null); setSelectedId(null); setHoveredId(null); }, [cancel]);

  // ?file=survey opens a sample directly. Without it the visitor starts at file selection.
  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(location.search), key = params.get('file');
    detectServer().then(found => {
      if (!alive) return;
      const useLive = found && params.get('data') !== 'recorded', first = SAMPLES.find(item => item.key === key);
      setLive(useLive);
      if (first) run(first.filename, options => openSample(key, { ...options, live: useLive }));
    });
    return () => { alive = false; request.current?.abort(); };
  }, [run]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 3600);
    return () => clearTimeout(timer);
  }, [notice]);

  const items = useMemo(() => (dataset?.measurements?.measurements ?? []).map(present), [dataset]);
  const layers = useMemo(() => {
    const found = new Map();
    items.forEach(item => {
      if (!found.has(item.layer)) found.set(item.layer, { name: item.layer, kind: item.kind, items: [] });
      found.get(item.layer).items.push(item);
    });
    return [...found.values()];
  }, [items]);
  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    return items.filter(item => !hidden.has(item.layer) && (!text || `${item.id} ${item.name} ${item.layer}`.toLowerCase().includes(text)));
  }, [items, hidden, query]);
  const selected = items.find(item => item.id === selectedId && !hidden.has(item.layer)) || null;
  const toggleLayer = useCallback(name => setHidden(set => { const next = new Set(set); if (!next.delete(name)) next.add(name); return next; }), []);
  const download = useCallback(async key => {
    try { setNotice(`Saved ${await exportDataset(dataset, key)}`); } catch (exception) { setError(exception.message); }
  }, [dataset]);

  return { live, dataset, items, layers, rows, busy, error, setError, notice, setNotice, selected, select: setSelectedId, hoveredId, hover: setHoveredId, hidden, toggleLayer, showAll: () => setHidden(new Set()), query, setQuery, recent, sample, upload, openRecent, cancel, close, download };
}
