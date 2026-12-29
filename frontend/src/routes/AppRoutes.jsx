import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { PageGuard, PageLoading } from "../relief/ui/PageGuard";

const Measure = lazy(() => import("../pages/Measure/Measure"));
const Quality = lazy(() => import("../pages/Quality/Quality"));
const Compare = lazy(() => import("../pages/Compare/Compare"));
const Topology = lazy(() => import("../pages/Topology/Topology"));
const RouteZones = lazy(() => import("../pages/Routes/Routes"));
const NotFound = lazy(() => import("../pages/NotFound/NotFound"));
const GeoGuide = lazy(() => import("../pages/GeoGuide/GeoGuide"));

function AppRoutes() {
  return (
    <Routes>
      {/* The server does the same in production. */}
      <Route path="/" element={<Navigate to="/geospatial" replace />} />
      <Route path="/geospatial" element={<PageGuard><Suspense fallback={<PageLoading>Opening GeoInsight</PageLoading>}><Measure /></Suspense></PageGuard>} />
      <Route path="/geospatial/quality" element={<PageGuard><Suspense fallback={<PageLoading>Opening Survey quality</PageLoading>}><Quality /></Suspense></PageGuard>} />
      <Route path="/geospatial/compare" element={<PageGuard><Suspense fallback={<PageLoading>Opening Compare</PageLoading>}><Compare /></Suspense></PageGuard>} />
      <Route path="/geospatial/topology" element={<PageGuard><Suspense fallback={<PageLoading>Opening Topology</PageLoading>}><Topology /></Suspense></PageGuard>} />
      <Route path="/geospatial/routes" element={<PageGuard><Suspense fallback={<PageLoading>Opening Routes and zones</PageLoading>}><RouteZones /></Suspense></PageGuard>} />
      <Route path="/geospatial/guide" element={<PageGuard><Suspense fallback={<PageLoading>Opening the guide</PageLoading>}><GeoGuide /></Suspense></PageGuard>} />
      <Route path="/geospatial/intelligence" element={<Navigate to="/geospatial/quality" replace />} />
      <Route path="*" element={<PageGuard><Suspense fallback={null}><NotFound /></Suspense></PageGuard>} />
    </Routes>
  );
}

export default AppRoutes;
