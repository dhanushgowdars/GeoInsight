import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { centreOf, kindOf, nameOf, shapeOf } from '../../relief/lib/geo';
import { addRecent, readRecent } from '../../relief/lib/recent';
import { EXAMPLE_DATASETS, getMeasuredDataset, sampleAsFile, uploadDataset } from '../../services/geospatialService';
import { exportDataset } from './exports';

const GEOMETRY_LABEL = { polygon: 'Areas', line: 'Lines', point: 'Points', unsupported: 'Other shapes' };
export const BY_SHAPE = ' shape';
/** The feature types that the table could always be filtered by. */
export const KINDS = { polygon: 'Areas', line: 'Lines', point: 'Points', unsupported: 'Other shapes', failed: 'Not measured' };
const fitsKind = (item, kind) => (kind === 'failed' ? item.status === 'FAILED' : kindOf(item.geometry_type) === kind);

/** Adds display fields to an API measurement. The measurement values are not changed. */
const present = item => {
  const shape = shapeOf(item),
    centre = centreOf(item) || (shape?.type === 'Point' ? shape.coordinates : null),
    warnings = [...new Set([...(item.warnings || []), ...(item.issues || []).filter(issue => issue.severity !== 'ERROR').map(issue => issue.message)])];
  return {
    ...item,
    name: nameOf(item),
    shape,
    centre,
    kind: kindOf(shape?.type || item.geometry_type),
    form: GEOMETRY_LABEL[kindOf(item.geometry_type)],
    notes: warnings,
    state: item.status === 'FAILED' ? 'bad' : warnings.length ? 'warning' : 'ok',
    percent: item.geodesic_measurement?.relative_difference_percent ?? null,
    difference: item.geodesic_measurement?.difference ?? null,
    geodesic: item.geodesic_measurement?.value ?? null,
    planar: item.measurement?.value ?? null,
    unit: item.measurement?.unit,
  };
};

/** Attributes that sort the file into a readable number of categories. */
function groupings(items) {
  const seen = new Map();
  items.forEach(item =>
    Object.entries(item.properties || {}).forEach(([key, value]) => {
      if (key.startsWith('_') || value == null || value === '' || typeof value === 'object') return;
      if (!seen.has(key)) seen.set(key, { count: 0, values: new Set() });
      const entry = seen.get(key);
      entry.count += 1;
      if (entry.values.size <= 40) entry.values.add(String(value));
    }),
  );
  return [...seen]
    .filter(
      ([key, { count, values }]) =>
        !/^(name|id|fid|objectid)$/i.test(key) && values.size > 1 && values.size <= 40 && values.size <= items.length * 0.6 && count >= items.length * 0.6,
    )
    .map(([key]) => key);
}
const LIKELY = /^(kind|type|category|class|layer|land_?use|feature_?type|zone)$/i;

const size = item => (item.planar == null ? -1 : item.planar);
const rank = item => (item.unit === 'm2' ? 0 : item.unit === 'm' ? 1 : 2);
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
export const ORDERS = [
  ['file', 'File order'],
  ['west', 'West to east'],
  ['size', 'Largest first'],
  ['percent', 'Largest difference first'],
  ['name', 'Name'],
];

export function useMeasure() {
  const [dataset, setDataset] = useState(null),
    [busy, setBusy] = useState(null),
    [problem, setProblem] = useState(null),
    [notice, setNotice] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(null),
    [hoveredIndex, setHoveredIndex] = useState(null),
    [hidden, setHidden] = useState(() => new Set());
  const [query, setQuery] = useState(''),
    [category, setCategory] = useState(null),
    [attention, setAttention] = useState(false),
    [kind, setKind] = useState(null),
    [recent, setRecent] = useState(readRecent),
    [alone, setAlone] = useState(false),
    [order, setOrder] = useState({ key: 'file', back: false }),
    [grouping, setGrouping] = useState(null);
  const request = useRef(null);

  // One request at a time. A new one cancels the last, and the open file stays until the new one is ready.
  const run = useCallback(async (filename, work) => {
    request.current?.abort();
    const controller = new AbortController(),
      current = () => request.current === controller;
    request.current = controller;
    setBusy({ filename, stage: 'Preparing' });
    setProblem(null);
    try {
      const bundle = await work(controller.signal, stage => {
        if (current()) setBusy({ filename, stage });
      });
      if (!current()) return;
      setSelectedIndex(null);
      setHoveredIndex(null);
      setHidden(new Set());
      setQuery('');
      setCategory(null);
      setAttention(false);
      setKind(null);
      setAlone(false);
      setOrder({ key: 'file', back: false });
      setGrouping(null);
      setDataset(bundle);
    } catch (exception) {
      if (current() && exception?.name !== 'AbortError')
        setProblem({ text: exception?.message || 'The file could not be processed.', again: exception?.retry ? { filename, work } : null });
    } finally {
      if (current()) setBusy(null);
    }
  }, []);

  const measure = useCallback(async (file, signal, stage) => {
    stage('Checking and measuring features');
    const record = await uploadDataset(file, signal);
    stage('Loading measurements');
    const bundle = await getMeasuredDataset(record.id, signal);
    setRecent(addRecent(record));
    return bundle;
  }, []);
  const upload = useCallback(
    file => {
      if (file) run(file.name, (signal, stage) => measure(file, signal, stage));
    },
    [run, measure],
  );
  const sample = useCallback(
    id => {
      const entry = EXAMPLE_DATASETS.find(item => item.id === id);
      run(entry.file, async (signal, stage) => {
        stage('Reading sample');
        return { ...(await measure(await sampleAsFile(entry, signal), signal, stage)), sample: entry };
      });
    },
    [run, measure],
  );
  const reopen = useCallback(
    file =>
      run(file.filename || 'Saved analysis', (signal, stage) => {
        stage('Loading saved analysis');
        return getMeasuredDataset(file.id, signal);
      }),
    [run],
  );
  const cancel = useCallback(() => {
    request.current?.abort();
    request.current = null;
    setBusy(null);
  }, []);
  const close = useCallback(() => {
    cancel();
    setProblem(null);
    setNotice('');
    setDataset(null);
    setSelectedIndex(null);
    setHoveredIndex(null);
    setAlone(false);
  }, [cancel]);
  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 4200);
    return () => clearTimeout(timer);
  }, [notice]);

  const raw = useMemo(() => (dataset?.measurements?.measurements ?? []).map(present), [dataset]);
  const fields = useMemo(() => groupings(raw), [raw]);
  const groupedBy = grouping ?? fields.find(key => LIKELY.test(key)) ?? BY_SHAPE;
  const items = useMemo(
    () =>
      raw.map(item => {
        const value = groupedBy === BY_SHAPE ? item.form : item.properties?.[groupedBy],
          layer = value == null || value === '' ? 'No value' : String(value);
        return { ...item, layer, text: `${item.id} ${item.name} ${item.geometry_type} ${layer} ${JSON.stringify(item.properties ?? {})}`.toLowerCase() };
      }),
    [raw, groupedBy],
  );
  const layers = useMemo(() => {
    const found = new Map();
    items.forEach(item => {
      if (!found.has(item.layer)) found.set(item.layer, { name: item.layer, kind: kindOf(item.geometry_type), count: 0 });
      found.get(item.layer).count += 1;
    });
    return [...found.values()];
  }, [items]);
  const flagged = useMemo(() => items.filter(item => item.state !== 'ok'), [items]);
  const kinds = useMemo(
    () =>
      Object.keys(KINDS)
        .map(key => ({ key, count: items.filter(item => fitsKind(item, key)).length }))
        .filter(entry => entry.count),
    [items],
  );
  const rows = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean),
      compare = SORTS[order.key];
    const list = items.filter(
      item =>
        !hidden.has(item.layer) &&
        (!category || item.layer === category) &&
        (!attention || item.state !== 'ok') &&
        (!kind || fitsKind(item, kind)) &&
        words.every(word => item.text.includes(word)),
    );
    list.sort((a, b) => (order.back ? -1 : 1) * compare(a, b) || a.index - b.index);
    return list;
  }, [items, hidden, category, attention, kind, query, order]);
  const filtering = Boolean(query.trim() || category || attention || kind),
    selected = useMemo(() => items.find(item => item.index === selectedIndex && !hidden.has(item.layer)) || null, [items, selectedIndex, hidden]);
  const toggleLayer = useCallback(
    name =>
      setHidden(set => {
        const next = new Set(set);
        if (!next.delete(name)) next.add(name);
        return next;
      }),
    [],
  );
  const clear = useCallback(() => {
    setQuery('');
    setCategory(null);
    setAttention(false);
    setKind(null);
  }, []);
  const reveal = useCallback(item => {
    setHidden(set => {
      if (!set.has(item.layer)) return set;
      const next = new Set(set);
      next.delete(item.layer);
      return next;
    });
    setSelectedIndex(item.index);
  }, []);
  // Nothing selected means nothing to show alone.
  const select = useCallback(index => {
    setSelectedIndex(index);
    if (index == null) setAlone(false);
  }, []);
  const group = useCallback(key => {
    setGrouping(key);
    setCategory(null);
    setHidden(new Set());
  }, []);
  const sortBy = useCallback(key => setOrder(now => ({ key, back: now.key === key ? !now.back : false })), []);
  const saving = useRef(null);
  const download = useCallback(
    async key => {
      saving.current?.abort();
      const controller = new AbortController();
      saving.current = controller;
      setProblem(null);
      try {
        const done = await exportDataset(dataset, key, controller.signal);
        if (saving.current === controller) setNotice(done);
      } catch (exception) {
        if (saving.current === controller && exception?.name !== 'AbortError')
          setProblem({ text: exception?.message || 'The document could not be prepared.', again: exception?.retry ? { document: key } : null });
      }
    },
    [dataset],
  );
  useEffect(() => () => saving.current?.abort(), []);
  /** Repeats what failed. Offered only when the same request can succeed later. */
  const retry = () => {
    if (problem?.again?.document) download(problem.again.document);
    else if (problem?.again) run(problem.again.filename, problem.again.work);
  };

  return {
    dataset,
    items,
    layers,
    rows,
    flagged,
    filtering,
    busy,
    problem,
    retry,
    setProblem,
    notice,
    selected,
    select,
    reveal,
    hoveredIndex,
    hover: setHoveredIndex,
    hidden,
    toggleLayer,
    showAll: () => {
      setHidden(new Set());
      clear();
    },
    query,
    setQuery,
    category,
    setCategory,
    attention,
    setAttention,
    kind,
    setKind,
    kinds,
    alone,
    setAlone,
    order,
    setOrder,
    sortBy,
    clear,
    fields,
    groupedBy,
    group,
    recent,
    sample,
    upload,
    reopen,
    cancel,
    close,
    download,
  };
}
