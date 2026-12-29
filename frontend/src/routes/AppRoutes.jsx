import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import Login from "../pages/Login/Login";
import Register from "../pages/Register/Register";
import Dashboard from "../pages/Dashboard/Dashboard";
import Assets from "../pages/Assets/Assets";
import Map from "../pages/Map/Map";
import Settings from "../pages/Settings/Settings";

import { PageGuard, PageLoading } from "../relief/ui/PageGuard";
import AppLayout from "../layouts/AppLayout";
import { getToken } from "../utils/storage";

const Measure = lazy(() => import("../pages/Measure/Measure"));
const Quality = lazy(() => import("../pages/Quality/Quality"));
const Compare = lazy(() => import("../pages/Compare/Compare"));
const Topology = lazy(() => import("../pages/Topology/Topology"));
const RouteZones = lazy(() => import("../pages/Routes/Routes"));
const NotFound = lazy(() => import("../pages/NotFound/NotFound"));
const GeoGuide = lazy(() => import("../pages/GeoGuide/GeoGuide"));

function ProtectedRoute({ children }) {
  return getToken() ? children : <Navigate to="/" replace />;
}

function PublicRoute({ children }) {
  return getToken() ? <Navigate to="/dashboard" replace /> : children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public evaluation entrypoint; existing auth-protected app is unchanged. */}
      <Route path="/geospatial" element={<PageGuard><Suspense fallback={<PageLoading>Opening GeoInsight</PageLoading>}><Measure /></Suspense></PageGuard>} />
      <Route path="/geospatial/quality" element={<PageGuard><Suspense fallback={<PageLoading>Opening Survey quality</PageLoading>}><Quality /></Suspense></PageGuard>} />
      <Route path="/geospatial/compare" element={<PageGuard><Suspense fallback={<PageLoading>Opening Compare</PageLoading>}><Compare /></Suspense></PageGuard>} />
      <Route path="/geospatial/topology" element={<PageGuard><Suspense fallback={<PageLoading>Opening Topology</PageLoading>}><Topology /></Suspense></PageGuard>} />
      <Route path="/geospatial/routes" element={<PageGuard><Suspense fallback={<PageLoading>Opening Routes and zones</PageLoading>}><RouteZones /></Suspense></PageGuard>} />
      <Route path="/geospatial/guide" element={<PageGuard><Suspense fallback={<PageLoading>Opening the guide</PageLoading>}><GeoGuide /></Suspense></PageGuard>} />
      <Route path="/geospatial/intelligence" element={<Navigate to="/geospatial/quality" replace />} />
      <Route path="/" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/assets" element={<Assets />} />
        <Route path="/map" element={<Map />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<PageGuard><Suspense fallback={null}><NotFound /></Suspense></PageGuard>} />
    </Routes>
  );
}

export default AppRoutes;
