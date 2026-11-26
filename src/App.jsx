import PricingSettings from "./pages/PricingSettings";
import SessionGate from "./components/SessionGate";
import { useEffect, lazy, Suspense } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import "./App.css";

// WEB PUSH
import { subscribeToWebPush } from "./utils/webPush";
import { getToken, getCurrentUser } from "./utils/auth";

// PAGES
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Categories from "./pages/Categories";
import Brands from "./pages/Brands";
import Orders from "./pages/Orders";
import Users from "./pages/Users";
import Slideshow from "./pages/Slideshow";
import Notifications from "./pages/Notifications";
import PhoneVerification from "./pages/PhoneVerification";
import AddAdmin from "./pages/AddAdmin";
const Invoice = lazy(() => import("./pages/Invoice"));
const CustomerAnalytics = lazy(() => import("./pages/CustomerAnalytics"));
const SalesIntelligence = lazy(() => import('./pages/SalesIntelligence'));
import PrivacyPolicy from "./pages/PrivacyPolicy";
import DeleteAccount from "./pages/DeleteAccount";
import Departments from "./pages/Departments";
// LAYOUT
import AdminLayout from "./layouts/AdminLayout";

// ============================================================
// AUTO SYNC WEB PUSH
// ============================================================

function AutoSyncWebPush() {
  useEffect(() => {
    const syncNotifications = async () => {
      try {
        const accessToken = getToken();

        if (!accessToken) {
          return;
        }

        const user = getCurrentUser();

        if (!user || user.role !== "admin") {
          return;
        }

        if (
          !("Notification" in window) ||
          !("serviceWorker" in navigator) ||
          !("PushManager" in window)
        ) {
          return;
        }

        const permission = Notification.permission;

        if (permission !== "granted") {
          return;
        }

        const subscription = await subscribeToWebPush(accessToken);

        if (!subscription || !subscription.endpoint) {
          console.log("WEB PUSH AUTO SYNC: No valid subscription returned.");
        }
      } catch (error) {
        console.error("WEB PUSH AUTO SYNC ERROR:", error instanceof Error ? error.name : 'Error');
      }
    };

    syncNotifications();
  }, []);

  return null;
}

// ============================================================
// PROTECTED ADMIN ROUTE
// ============================================================
//
// NOTE: this check only controls what renders in the browser.
// It does not (and cannot) replace real authorization checks on
// the backend - anyone can edit browser storage and bypass this.
// Make sure every admin API route independently verifies the
// token + role server-side.
// ============================================================

function ProtectedRoute({ children }) {
  return <SessionGate>{children}</SessionGate>;
}

// ============================================================
// APP
// ============================================================

function App() {
  return (
    <BrowserRouter>
      <AutoSyncWebPush />

      <Routes>
        {/* PUBLIC */}
        <Route path="/login" element={<SessionGate login><Login /></SessionGate>} />

        {/* PROTECTED ADMIN AREA */}
        <Route
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/sales-intelligence" element={<Suspense fallback={<div role="status">Loading sales intelligence…</div>}><SalesIntelligence /></Suspense>} />
          <Route path="/customer-analytics" element={<Suspense fallback={<div role="status">Loading customer analytics…</div>}><CustomerAnalytics /></Suspense>} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/invoices/:invoiceId" element={<Suspense fallback={<div className="loading">Loading...</div>}><Invoice /></Suspense>} />
          <Route path="/products" element={<Products />} />
          <Route path="/pricing" element={<PricingSettings />} />
          <Route path="/users" element={<Users />} />
          <Route
            path="/phone-verification"
            element={<PhoneVerification />}
          />
          <Route path="/add-admin" element={<AddAdmin />} />
          <Route path="/departments" element={<Departments />} />
<Route path="/categories" element={<Categories />} />
          <Route path="/brands" element={<Brands />} />
          <Route path="/slideshow" element={<Slideshow />} />
          <Route path="/notifications" element={<Notifications />} />
        </Route>

        {/* DEFAULT / UNKNOWN */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
        <Route
  path="/privacy-policy"
  element={<PrivacyPolicy />}
/>

<Route
  path="/delete-account"
  element={<DeleteAccount />}
/>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
