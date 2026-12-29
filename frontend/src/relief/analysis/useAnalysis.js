import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getMeasuredDataset, sampleAsFile, uploadDataset } from '../../services/geospatialService';
import { DEMOS, verifyDemo } from '../../pages/SpatialIntelligence/demoContracts.mjs';
import { kindOf } from '../lib/geo';
import { EXAMPLES } from './examples';
import { present } from '../lib/present';
import { addRecent, readRecent } from '../lib/recent';

const WORD = { polygon: 'areas', line: 'lines' };
const measuredKinds = dataset => new Set(dataset.measurements.measurements.filter(item => item.status === 'MEASURED').map(item => kindOf(item.geometry_type)));

/** Names a feature the way the server's results do: by its name, or else by the ID in the file. */
const label = item => (/^Feature \d+$/.test(item.name) && item.id && item.id !== String(item.index + 1) ? { ...item, name: String(item.id) } : item);
const read = dataset => ({ ...dataset, items: dataset.measurements.measurements.map(present).map(label) });

/**
 * The files a tool needs and the server's result for them.
 * `roles` is [{ key, name, kind, optional }]. `execute(files, signal)` asks the server for the result.
 * The page keeps showing the last files and result until the new ones are complete.
 */
export function useAnalysis({ tool, roles, execute }) {
  const [shown, setShown] = useState({ files: {}, result: null, failure: null, check: null }),
    [loading, setLoading] = useState({}),
    [analysing, setAnalysing] = useState(false),
    [problem, setProblem] = useState(null),
    [notice, setNotice] = useState(''),
    [recent, setRecent] = useState(readRecent);
  // The newest file for each role, which can be ahead of what is shown.
  const files = useRef({}),
    loads = useRef({}),
    run = useRef(null);

  const analyse = useCallback(
    async next => {
      run.current?.abort();
      const complete = roles.every(role => role.optional || next[role.key]);
      if (!complete) {
        setAnalysing(false);
        setShown({ files: next, result: null, failure: null, check: null });
        return;
      }
      const controller = new AbortController(),
        current = () => run.current === controller;
      run.current = controller;
      setAnalysing(true);
      try {
        const result = await execute(next, controller.signal);
        // Only the unchanged sample files are checked against their known values.
        const names = DEMOS[tool].files,
          sample = Object.keys(next).length === names.length && names.every(file => next[file.role]?.sample === file.name);
        if (current())
          setShown({ files: next, result, failure: null, check: sample ? verifyDemo(tool, tool === 'quality' ? { quality: result } : result) : null });
      } catch (exception) {
        if (current() && exception?.name !== 'AbortError')
          setShown({
            files: next,
            result: null,
            check: null,
            failure: { text: exception?.message || 'The server could not complete this analysis.', retry: true },
          });
      } finally {
        if (current()) {
          setAnalysing(false);
          run.current = null;
        }
      }
    },
    [execute, roles, tool],
  );

  const load = useCallback(
    async (role, filename, get) => {
      loads.current[role]?.abort();
      const controller = new AbortController(),
        current = () => loads.current[role] === controller,
        stage = text => {
          if (current()) setLoading(now => ({ ...now, [role]: { filename, stage: text } }));
        };
      loads.current[role] = controller;
      setProblem(null);
      stage('Preparing');
      try {
        const dataset = read(await get(controller.signal, stage)),
          wanted = roles.find(entry => entry.key === role);
        if (!current()) return;
        if (wanted.kind && !measuredKinds(dataset).has(wanted.kind))
          throw new Error(`${filename} has no measured ${WORD[wanted.kind]}. “${wanted.name}” needs a file with ${WORD[wanted.kind]}.`);
        files.current = { ...files.current, [role]: dataset };
        await analyse(files.current);
      } catch (exception) {
        if (current() && exception?.name !== 'AbortError')
          setProblem({ text: exception?.message || 'The file could not be processed.', again: exception?.retry ? { load: [role, filename, get] } : null });
      } finally {
        if (current()) {
          delete loads.current[role];
          setLoading(now => Object.fromEntries(Object.entries(now).filter(([key]) => key !== role)));
        }
      }
    },
    [analyse, roles],
  );

  const put = useCallback(async (file, signal, stage) => {
    stage('Checking and measuring features');
    const record = await uploadDataset(file, signal);
    stage('Loading features');
    const dataset = await getMeasuredDataset(record.id, signal);
    setRecent(addRecent(record));
    return dataset;
  }, []);
  const upload = useCallback(
    (role, file) => {
      if (file) load(role, file.name, (signal, stage) => put(file, signal, stage));
    },
    [load, put],
  );
  const reopen = useCallback(
    (role, file) =>
      load(role, file.filename || 'Saved file', (signal, stage) => {
        stage('Loading saved file');
        return getMeasuredDataset(file.id, signal);
      }),
    [load],
  );

  const stop = useCallback(() => {
    Object.values(loads.current).forEach(controller => controller.abort());
    loads.current = {};
    run.current?.abort();
    run.current = null;
    setLoading({});
    setAnalysing(false);
  }, []);
  /** Stops what is running and goes back to the files that are shown. */
  const cancel = useCallback(() => {
    stop();
    files.current = shown.files;
  }, [stop, shown.files]);
  const reset = useCallback(() => {
    stop();
    files.current = {};
    setProblem(null);
    setShown({ files: {}, result: null, failure: null, check: null });
  }, [stop]);
  const remove = useCallback(
    role => {
      loads.current[role]?.abort();
      files.current = { ...files.current };
      delete files.current[role];
      analyse(files.current);
    },
    [analyse],
  );
  const swap = useCallback(
    (a, b) => {
      files.current = { ...files.current, [a]: files.current[b], [b]: files.current[a] };
      analyse(files.current);
    },
    [analyse],
  );

  /** Prepared files, sent through the same upload as any other file. `example` files show a real place; the others have known answers. */
  const prepared = useCallback(
    async example => {
      const list = example ? EXAMPLES[tool].files : DEMOS[tool].files;
      stop();
      const controller = new AbortController(),
        current = () => loads.current.sample === controller;
      loads.current.sample = controller;
      setProblem(null);
      setLoading({ sample: { filename: `${example ? 'Example' : 'Sample'} ${list.length > 1 ? 'files' : 'file'}`, stage: 'Checking and measuring features' } });
      try {
        const entries = await Promise.all(
          list.map(async ({ role, name }) => {
            const file = await sampleAsFile({ path: `/samples/${name}`, file: name.split('/').pop(), type: 'application/geo+json' }, controller.signal);
            return [role, { ...read(await put(file, controller.signal, () => {})), sample: name }];
          }),
        );
        if (!current()) return;
        files.current = Object.fromEntries(entries);
        await analyse(files.current);
      } catch (exception) {
        if (current() && exception?.name !== 'AbortError')
          setProblem({ text: exception?.message || 'The sample could not be opened.', again: exception?.retry ? { prepared: true, example } : null });
      } finally {
        if (current()) {
          delete loads.current.sample;
          setLoading({});
        }
      }
    },
    [analyse, put, stop, tool],
  );
  const sample = useCallback(() => prepared(false), [prepared]),
    example = useCallback(() => prepared(true), [prepared]);

  const retry = useCallback(() => analyse(files.current), [analyse]);
  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 4200);
    return () => clearTimeout(timer);
  }, [notice]);

  const saving = useRef(null);
  /** `work(signal)` saves a file and returns a sentence for the notice. */
  const download = useCallback(async work => {
    saving.current?.abort();
    const controller = new AbortController();
    saving.current = controller;
    setProblem(null);
    try {
      const done = await work(controller.signal);
      if (saving.current === controller) setNotice(done);
    } catch (exception) {
      if (saving.current === controller && exception?.name !== 'AbortError')
        setProblem({ text: exception?.message || 'The file could not be prepared.', again: exception?.retry ? { download: work } : null });
    }
  }, []);
  useEffect(() => () => saving.current?.abort(), []);

  /** Repeats what failed. Offered only when the same request can succeed later. */
  const tryAgain = () => {
    const { again } = problem || {};
    if (again?.load) load(...again.load);
    else if (again?.prepared) prepared(again.example);
    else if (again?.download) download(again.download);
  };

  const busy = useMemo(() => {
    const list = Object.values(loading);
    if (list.length) return { ...list[0], stage: analysing ? 'Working out the result' : list[0].stage };
    return analysing ? { filename: roles.length > 1 ? 'Your files' : 'Your file', stage: 'Working out the result' } : null;
  }, [loading, analysing, roles.length]);

  return {
    tool,
    roles,
    ...shown,
    open: Object.keys(shown.files).length > 0,
    missing: roles.filter(role => !role.optional && !shown.files[role.key]),
    loading,
    busy,
    problem,
    setProblem,
    notice,
    recent,
    upload,
    reopen,
    remove,
    swap,
    reset,
    cancel,
    sample,
    example,
    // Shown while any of the example's own files is on the page.
    note: EXAMPLES[tool].files.some(({ role, name }) => shown.files[role]?.sample === name) ? EXAMPLES[tool].note : null,
    retry,
    tryAgain,
    download,
  };
}
