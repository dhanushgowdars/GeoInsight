import { BookOpen, CirclesThreePlus, Code, GitDiff, Path, Ruler, SealCheck } from '@phosphor-icons/react';
import { API_DOCS_URL } from '../../services/server';

/** The workspaces, each with the address it has always had. */
export const WORKSPACES = [
  { key: 'measure', to: '/geospatial', label: 'Measure', detail: 'Areas and lengths from a file', icon: Ruler },
  { key: 'compare', to: '/geospatial/compare', label: 'Compare', detail: 'What changed between two surveys', icon: GitDiff },
  { key: 'routes', to: '/geospatial/routes', label: 'Routes', detail: 'Length inside and outside zones', icon: Path },
  { key: 'quality', to: '/geospatial/quality', label: 'Survey quality', detail: 'Check geometry before you rely on it', icon: SealCheck },
  { key: 'topology', to: '/geospatial/topology', label: 'Topology', detail: 'Overlaps and uncovered areas', icon: CirclesThreePlus },
];
const GUIDE = { key: 'guide', to: '/geospatial/guide', label: 'Guide', detail: 'Methods, limits and a walkthrough', icon: BookOpen };
export const TOOLS = [...WORKSPACES, GUIDE];
export const API_DOCS = { href: API_DOCS_URL, label: 'API documentation', detail: 'Opens in a new tab', icon: Code };
