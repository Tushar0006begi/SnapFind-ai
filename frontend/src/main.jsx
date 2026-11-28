import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./index.css";
import EventScannerPage from "./pages/EventScannerPage.jsx";
import GuestGalleryPage from "./pages/GuestGalleryPage.jsx";
import PhotoDetailPage from "./pages/PhotoDetailPage.jsx";
import AdminDashboardPage from "./pages/AdminDashboardPage.jsx";
import CreateEventPage from "./pages/CreateEventPage.jsx";
import EventDetailAndQrPage from "./pages/EventDetailAndQrPage.jsx";
import NotificationsOptInPage from "./pages/NotificationsOptInPage.jsx";
import GuestSettingsPage from "./pages/GuestSettingsPage.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        {/* Landing Page: Mobile Event QR Scanner & 6-digit Code Entry */}
        <Route path="/" element={<EventScannerPage />} />
        <Route path="/scan" element={<EventScannerPage />} />
        <Route path="/join" element={<EventScannerPage />} />

        {/* Admin Dashboard */}
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/admin/create-event" element={<CreateEventPage />} />
        <Route path="/admin/events/:customUrl/qr" element={<EventDetailAndQrPage />} />
        <Route path="/admin/events/:customUrl" element={<EventDetailAndQrPage />} />
        <Route path="/admin/event-detail" element={<EventDetailAndQrPage />} />
        <Route path="/admin/kiosk" element={<EventDetailAndQrPage />} />

        {/* Screen A6: Photo Detail View */}
        <Route path="/event/:customUrl/photo/:photoId" element={<PhotoDetailPage />} />

        {/* Screen A10: Notifications Opt-In & Push */}
        <Route path="/event/:customUrl/notifications" element={<NotificationsOptInPage />} />

        {/* Screen A11: Guest Settings & Privacy */}
        <Route path="/event/:customUrl/settings" element={<GuestSettingsPage />} />

        {/* /event/:customUrl — the URL guests land on after scanning or joining an event */}
        <Route path="/event/:customUrl" element={<GuestGalleryPage />} />

        {/* Fallback to Scanner Page */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
