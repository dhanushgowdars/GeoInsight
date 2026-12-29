import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { PageGuard, PageLoading } from "../relief/ui/PageGuard";
import { getToken } from "../utils/storage";

const Measure = lazy(() => import("../pages/Measure/Measure"));
const Quality = lazy(() => import("../pages/Quality/Quality"));
const Compare = lazy(() => import("../pages/Compare/Compare"));
const Topology = lazy(() => import("../pages/Topology/Topology"));
const RouteZones = lazy(() => import("../pages/Routes/Routes"));
// GeoAsset Tracker. Nothing in GeoInsight needs its code, so it loads only at its own addresses.
const Login = lazy(() => import("../pages/Login/Login"));
const Register = lazy(() => import("../pages/Register/Register"));
const AppLayout = lazy(() => import("../layouts/AppLayout"));
const Dashboard = lazy(() => import("../pages/Dashboard/Dashboard"));
const Assets = lazy(() => import("../pages/Assets/Assets"));
const Map = lazy(() => import("../pages/Map/Map"));
const Settings = lazy(() => import("../pages/Settings/Settings"));

const NotFound = lazy(() => import("../pages/NotFound/NotFound"));
const GeoGuide = lazy(() => import("../pages/GeoGuide/GeoGuide"));

function ProtectedRoute({ children }) {
  return getToken() ? children : <Navigate to="/" replace />;
}

function PublicRoute({ children }) {
  return getToken() ? <Navigate to="/dashboard" replace /> : children;
}

const Tracker = ({ children }) => (
  <PageGuard>
    <Suspense fallback={null}>{children}</Suspense>
  </PageGuard>
);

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
      <Route path="/" element={<PublicRoute><Tracker><Login /></Tracker></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Tracker><Register /></Tracker></PublicRoute>} />
      <Route element={<ProtectedRoute><Tracker><AppLayout /></Tracker></ProtectedRoute>}>
        <Route path="/dashboard" element={<Tracker><Dashboard /></Tracker>} />
        <Route path="/assets" element={<Tracker><Assets /></Tracker>} />
        <Route path="/map" element={<Tracker><Map /></Tracker>} />
        <Route path="/settings" element={<Tracker><Settings /></Tracker>} />
      </Route>
      <Route path="*" element={<PageGuard><Suspense fallback={null}><NotFound /></Suspense></PageGuard>} />
    </Routes>
  );
}

export default AppRoutes;
