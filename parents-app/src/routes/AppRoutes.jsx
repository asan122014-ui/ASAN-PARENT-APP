import { useLayoutEffect } from "react";
import DailyAttendance from "../components/DailyAttendance";
import { scrollAppTo } from "../layout/appViewport";
import InstituteTransport from '../components/InstituteTransport';
import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import Login from "../pages/auth/Login";
import RefundPolicyPage from "../pages/RefundPolicyPage";

import TripDetails from "../pages/main/TripDetails";
import MainScreen from "../pages/main/MainScreen";
import InvoiceDetails from "../pages/main/InvoiceDetails";
import BookRide from "../pages/main/BookRide";
import CommuteBooking from "../pages/main/CommuteBooking";
import BookingPayment from "../pages/main/BookingPayment";
import NotificationDetails from "../pages/main/NotificationDetails";

import ProtectedParentRoute from "./ProtectedParentRoute";

/* =========================================================
   APP ROUTES
========================================================= */

function RideEntry() {
  let instituteManaged = false;
  try { instituteManaged = JSON.parse(localStorage.getItem('parent') || '{}').accountSource === 'institute'; } catch {}
  return instituteManaged ? <InstituteTransport /> : <BookRide />;
}

function CommuteEntry({ mode }) {
  let instituteManaged = false;
  try { instituteManaged = JSON.parse(localStorage.getItem('parent') || '{}').accountSource === 'institute'; } catch {}
  return instituteManaged ? <Navigate to="/app" replace /> : <CommuteBooking key={mode} mode={mode} />;
}

function AppRoutes() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    scrollAppTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return (
    <Routes>
      <Route path="/booking-payment/:id" element={<ProtectedParentRoute><BookingPayment /></ProtectedParentRoute>} />
      <Route path="/daily-attendance" element={<ProtectedParentRoute><DailyAttendance /></ProtectedParentRoute>} />
      <Route path="/notification/:id" element={<ProtectedParentRoute><NotificationDetails /></ProtectedParentRoute>} />

      {/* =====================================================
          PUBLIC
      ===================================================== */}

      <Route path="/refund-and-cancellation" element={<RefundPolicyPage />} />
      <Route
        path="/"
        element={
          <Login />
        }
      />

      {/* =====================================================
          PROTECTED PARENT ROUTES
      ===================================================== */}

      <Route
        path="/app"
        element={
          <ProtectedParentRoute>
            <MainScreen />
          </ProtectedParentRoute>
        }
      />

      <Route
        path="/book-ride"
        element={
          <ProtectedParentRoute>
            <RideEntry />
          </ProtectedParentRoute>
        }
      />
      <Route path="/book-office" element={<ProtectedParentRoute><CommuteEntry mode="office" /></ProtectedParentRoute>} />
      <Route path="/book-tuition" element={<ProtectedParentRoute><CommuteEntry mode="tuition" /></ProtectedParentRoute>} />
      <Route
        path="/tracking"
        element={
          <ProtectedParentRoute>
            <TripDetails />
          </ProtectedParentRoute>
        }
      />

      <Route
        path="/invoice/:id"
        element={
          <ProtectedParentRoute>
            <InvoiceDetails />
          </ProtectedParentRoute>
        }
      />

      {/* =====================================================
          FALLBACK
      ===================================================== */}

      <Route
        path="*"
        element={
          <Navigate
            to="/"
            replace
          />
        }
      />

    </Routes>
  );
}

export default AppRoutes;



