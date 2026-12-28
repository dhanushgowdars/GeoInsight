import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLES, checkFile, detectServer, exportDataset, measureFile, openSample } from '../../v4-measure/shared/data';
import { centreOf, kindOf, nameOf, shapeOf } from '../../v4-measure/shared/geo';

const GEOMETRY_LABEL = { polygon: 'Areas', line: 'Lines', point: 'Points', unsupported: 'Other shapes' };
export const BY_SHAPE = ' shape';

/** Adds display fields to an API measurement. The measurement values are not changed. */
const present = item => {
  const shape = shapeOf(item), centre = centreOf(item) || (shape?.type === 'Point' ? shape.coordinates : null), warnings = [...new Set([...(item.warnings || []), ...(item.issues || []).filter(issue => issue.severity !== 'ERROR').map(issue => issue.message)])];
  return { ...item, name: nameOf(item), shape, centre, kind: kindOf(shape?.type || item.geometry_type), form: GEOMETRY_LABEL[kindOf(item.geometry_type)], notes: warnings, state: item.status === 'FAILED' ? 'bad' : warnings.length ? 'warning' : 'ok',
    percent: item.geodesic_measurement?.relative_difference_percent ?? null, difference: item.geodesic_measurement?.difference ?? null, geodesic: item.geodesic_measurement?.value ?? null, planar: item.measurement?.value ?? null, unit: item.measurement?.unit };
};

/** Attributes that sort the file into a readable number of categories. */
function groupings(items) {
  const seen = new Map();
  items.forEach(item => Object.entries(item.properties || {}).forEach(([key, value]) => {
    if (value == null || value === '' || typeof value === 'object') return;
    if (!seen.has(key)) seen.set(key, { count: 0, values: new Set() });
    const entry = seen.get(key); entry.count += 1; if (entry.values.size <= 40) entry.values.add(String(value));
  }));
  return [...seen].filter(([key, { count, values }]) => !/^(name|id|fid|objectid)$/i.test(key) && values.size > 1 && values.size <= 40 && values.size <= items.length * 0.6 && count >= items.length * 0.6).map(([key]) => key);
}
const LIKELY = /^(kind|type|category|class|layer|land_?use|feature_?type|zone)$/i;

const size = item => item.planar == null ? -1 : item.planar;
const rank = item => item.unit === 'm2' ? 0 : item.unit === 'm' ? 1 : 2;
const SORTS = {
  file: (a, b) => a.index - b.index,
  name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }),
  category: (a, b) => a.layer.localeCompare(b.layer),
  west: (a, b) => (a.centre?.[0] ?? 999) - (b.centre?.[0] ?? 999),
  size: (a, b) => rank(a) - rank(b) || size(b) - size(a),
  geodesic: (a, b) => rank(a) - rank(b) || (b.geodesic ?? -1) - (a.geodesic ?? -1),
  gap: (a, b) => rank(a) - rank(b) || Math.abs(b.difference ?? 0) - Math.abs(a.difference ?? 0),
  percent: (a, b) => (b.percent == null ? -1 : Math.abs(b.percent)) - (a.percent == null ? -1 : Math.abs(a.percent)),
  state: (a, b) => ['bad', 'warning', 'ok'].indexOf(a.state) - ['bad', 'warning', 'ok'].indexOf(b.state),
};
export const ORDERS = [['file', 'File order'], ['west', 'West to east'], ['size', 'Largest first'], ['percent', 'Largest difference first'], ['name', 'Name']];

// Asked once. A file opened before the answer arrives waits for it.
let answer;
const server = () => { answer ??= detectServer().then(found => Boolean(found) && new URLSearchParams(location.search).get('data') !== 'recorded'); return answer; };

export function useWorkspace() {
  const [live, setLive] = useState(null), [dataset, setDataset] = useState(null), [busy, setBusy] = useState(null), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(null), [hoveredIndex, setHoveredIndex] = useState(null), [hidden, setHidden] = useState(() => new Set());
  const [query, setQuery] = useState(''), [category, setCategory] = useState(null), [attention, setAttention] = useState(false), [order, setOrder] = useState({ key: 'file', back: false }), [grouping, setGrouping] = useState(null);
  const request = useRef(null);

  const run = useCallback(async (filename, work) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy({ filename, stage: 'Preparing' }); setError('');
    try {
      const bundle = await work({ signal: controller.signal, onStage: stage => request.current === controller && setBusy({ filename, stage }) });
      if (request.current !== controller) return;
      setSelectedIndex(null); setHoveredIndex(null); setHidden(new Set()); setQuery(''); setCategory(null); setAttention(false); setOrder({ key: 'file', back: false }); setGrouping(null);
      setDataset(bundle);
    } catch (exception) {
      if (request.current === controller && exception.name !== 'AbortError') setError(exception.message);
    } finally {
      if (request.current === controller) setBusy(null);
    }
  }, []);

  const sample = useCallback(key => run(SAMPLES.find(item => item.key === key).filename, async options => openSample(key, { ...options, live: await server() })), [run]);
  const upload = useCallback(file => {
    if (!file) return;
    const problem = checkFile(file);
    if (problem) { setError(problem); return; }
    run(file.name, async options => measureFile(file, { ...options, live: await server() }));
  }, [run]);
  const cancel = useCallback(() => { request.current?.abort(); request.current = null; setBusy(null); }, []);
  const close = useCallback(() => { cancel(); setError(''); setDataset(null); setSelectedIndex(null); setHoveredIndex(null); }, [cancel]);

  // ?file=survey opens a sample directly. Without it the visitor starts at file selection.
  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(location.search), key = params.get('file');
    server().then(useLive => {
      if (!alive) return;
      const first = SAMPLES.find(item => item.key === key);
      setLive(useLive);
      if (first) run(first.filename, options => openSample(key, { ...options, live: useLive }));
    });
    return () => { alive = false; request.current?.abort(); };
  }, [run]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 4200);
    return () => clearTimeout(timer);
  }, [notice]);

  const raw = useMemo(() => (dataset?.measurements?.measurements ?? []).map(present), [dataset]);
  const fields = useMemo(() => groupings(raw), [raw]);
  const groupedBy = grouping ?? fields.find(key => LIKELY.test(key)) ?? BY_SHAPE;
  const items = useMemo(() => raw.map(item => { const value = groupedBy === BY_SHAPE ? item.form : item.properties?.[groupedBy], layer = value == null || value === '' ? 'No value' : String(value); return { ...item, layer, text: `${item.id} ${item.name} ${layer} ${Object.values(item.properties || {}).filter(entry => typeof entry !== 'object').join(' ')}`.toLowerCase() }; }), [raw, groupedBy]);
  const layers = useMemo(() => {
    const found = new Map();
    items.forEach(item => {
      if (!found.has(item.layer)) found.set(item.layer, { name: item.layer, kind: kindOf(item.geometry_type), count: 0 });
      found.get(item.layer).count += 1;
    });
    return [...found.values()];
  }, [items]);
  const flagged = useMemo(() => items.filter(item => item.state !== 'ok'), [items]);
  const rows = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean), compare = SORTS[order.key];
    const list = items.filter(item => !hidden.has(item.layer) && (!category || item.layer === category) && (!attention || item.state !== 'ok') && words.every(word => item.text.includes(word)));
    list.sort((a, b) => (order.back ? -1 : 1) * compare(a, b) || a.index - b.index);
    return list;
  }, [items, hidden, category, attention, query, order]);
  const filtering = Boolean(query.trim() || category || attention), selected = useMemo(() => items.find(item => item.index === selectedIndex && !hidden.has(item.layer)) || null, [items, selectedIndex, hidden]);
  const toggleLayer = useCallback(name => setHidden(set => { const next = new Set(set); if (!next.delete(name)) next.add(name); return next; }), []);
  const clear = useCallback(() => { setQuery(''); setCategory(null); setAttention(false); }, []);
  const reveal = useCallback(item => { setHidden(set => { if (!set.has(item.layer)) return set; const next = new Set(set); next.delete(item.layer); return next; }); setSelectedIndex(item.index); }, []);
  const group = useCallback(key => { setGrouping(key); setCategory(null); setHidden(new Set()); }, []);
  const sortBy = useCallback(key => setOrder(now => ({ key, back: now.key === key ? !now.back : false })), []);
  const download = useCallback(async key => {
    try { setNotice(`Saved ${await exportDataset(dataset, key)}`); } catch (exception) { setError(exception.message); }
  }, [dataset]);

  return { live, dataset, items, layers, rows, flagged, filtering, busy, error, setError, notice, setNotice, selected, select: setSelectedIndex, reveal, hoveredIndex, hover: setHoveredIndex, hidden, toggleLayer, showAll: () => { setHidden(new Set()); clear(); }, query, setQuery, category, setCategory, attention, setAttention, order, setOrder, sortBy, clear, fields, groupedBy, group, sample, upload, cancel, close, download };
}
