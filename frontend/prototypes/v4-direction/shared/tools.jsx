import { CirclesThreePlus, Path, Ruler, SealCheck, GitDiff } from '@phosphor-icons/react';

/** The tools of the current application. Only Measure exists in this prototype. */
export const TOOLS = [
  { key: 'measure', label: 'Measure', detail: 'Areas and lengths from a file', icon: Ruler },
  { key: 'quality', label: 'Quality', detail: 'Check geometry before you rely on it', icon: SealCheck },
  { key: 'compare', label: 'Compare', detail: 'What changed between two versions', icon: GitDiff },
  { key: 'topology', label: 'Topology', detail: 'Overlaps, gaps and shared edges', icon: CirclesThreePlus },
  { key: 'routes', label: 'Routes', detail: 'Paths across a network', icon: Path },
];
