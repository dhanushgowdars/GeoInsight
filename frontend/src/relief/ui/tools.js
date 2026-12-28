import { BookOpen, CirclesThreePlus, Code, GitDiff, Path, Ruler, SealCheck } from '@phosphor-icons/react';

/** Every GeoInsight tool, with the address it has always had. */
export const TOOLS = [
  { key: 'measure', to: '/geospatial', label: 'Measure', detail: 'Areas and lengths from a file', icon: Ruler },
  { key: 'quality', to: '/geospatial/quality', label: 'Survey quality', detail: 'Check geometry before you rely on it', icon: SealCheck },
  { key: 'compare', to: '/geospatial/compare', label: 'Compare surveys', detail: 'What changed between two versions', icon: GitDiff },
  { key: 'topology', to: '/geospatial/topology', label: 'Topology', detail: 'Overlaps and uncovered areas', icon: CirclesThreePlus },
  { key: 'routes', to: '/geospatial/routes', label: 'Routes and zones', detail: 'Length inside and outside zones', icon: Path },
  { key: 'guide', to: '/geospatial/guide', label: 'Guide', detail: 'Methods, limits and a walkthrough', icon: BookOpen },
];
export const API_DOCS = { href: '/docs', label: 'API documentation', detail: 'Opens in a new tab', icon: Code };
