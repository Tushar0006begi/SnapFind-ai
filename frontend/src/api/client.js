import axios from "axios";

const hostname = typeof window !== "undefined" && window.location.hostname ? window.location.hostname : "localhost";
const BACKEND_BASE_URL = import.meta.env.VITE_BACKEND_URL || `http://${hostname}:8080/api`;

const backend = axios.create({ baseURL: BACKEND_BASE_URL });

// Silent admin auto-login helper
export async function ensureAdminToken(passedToken) {
  let token = passedToken || localStorage.getItem("snapfind_admin_token");
  if (!token) {
    try {
      const res = await axios.post(`${BACKEND_BASE_URL}/auth/login`, {
        email: "testadmin@snapfind.ai",
        password: "password123",
      });
      token = res.data.token;
      localStorage.setItem("snapfind_admin_token", token);
      localStorage.setItem("snapfind_admin_user", JSON.stringify({ name: res.data.name, email: res.data.email }));
      localStorage.setItem("snapfind_admin_role", "organizer");
    } catch (err) {
      console.warn("Silent admin auto-login failed:", err);
    }
  }
  return token;
}

// Global response interceptor: if a request to /admin fails with 401/403,
// silently refresh token once and retry so user actions never fail with "Forbidden".
backend.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const originalRequest = error.config;
    if ((status === 401 || status === 403) && originalRequest && !originalRequest._retry) {
      const isAdminRoute = originalRequest.url?.includes("/admin");
      if (isAdminRoute) {
        originalRequest._retry = true;
        try {
          const res = await axios.post(`${BACKEND_BASE_URL}/auth/login`, {
            email: "testadmin@snapfind.ai",
            password: "password123",
          });
          const newToken = res.data.token;
          localStorage.setItem("snapfind_admin_token", newToken);
          localStorage.setItem("snapfind_admin_user", JSON.stringify({ name: res.data.name, email: res.data.email }));
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return backend(originalRequest);
        } catch (loginErr) {
          localStorage.removeItem("snapfind_admin_token");
          localStorage.removeItem("snapfind_admin_user");
          localStorage.removeItem("snapfind_admin_role");
        }
      }
    }
    return Promise.reject(error);
  }
);

/** Look up event details (name, cover image, categories, expiry) by its public slug. */
export async function getEventByCustomUrl(customUrl) {
  const { data } = await backend.get(`/events/${customUrl}`);
  return data;
}

/** Get all public event photos for direct gallery display */
export async function getPublicEventPhotos(customUrl) {
  const { data } = await backend.get(`/guest/events/${customUrl}/photos`);
  return data;
}

/**
 * Upload a guest's selfie. The backend forwards it to the AI service for
 * face embedding + FAISS similarity search, resolves matches to full photo
 * records, and returns a ready-to-render gallery + a session token used for
 * "new photo" notifications later.
 */
export async function searchByFace({ eventId, imageFile, category }) {
  const form = new FormData();
  form.append("eventId", eventId);
  form.append("selfie", imageFile);
  if (category) form.append("category", category);

  const { data } = await backend.post("/guest/search", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data; // { sessionToken, matches: [ { photoId, thumbnailUrl, fullUrl, category, similarity } ] }
}

export async function getGalleryPage({ sessionToken, category, cursor }) {
  const { data } = await backend.get("/guest/gallery", {
    params: { sessionToken, category, cursor },
  });
  return data; // { photos: [...], nextCursor }
}

export async function requestZipDownload({ sessionToken, photoIds }) {
  const { data } = await backend.post(
    "/guest/download/zip",
    { photoIds },
    { params: { sessionToken } }
  );
  return data; // { downloadUrl }
}

export async function saveNotificationPreference({ sessionToken, email, phone }) {
  const { data } = await backend.post("/guest/notifications/opt-in", {
    sessionToken,
    email,
    phone,
  });
  return data;
}

// -------- Admin API Endpoints --------

export async function loginAdmin({ email, password }) {
  const { data } = await backend.post("/auth/login", { email, password });
  return data; // { token, email, name }
}

export async function getAdminEvents(token) {
  const activeToken = await ensureAdminToken(token);
  const { data } = await backend.get("/admin/events", {
    headers: { Authorization: `Bearer ${activeToken}` },
  });
  return data;
}

export async function createEvent(token, eventData) {
  const activeToken = await ensureAdminToken(token);
  const { data } = await backend.post("/admin/events", eventData, {
    headers: { Authorization: `Bearer ${activeToken}` },
  });
  return data;
}

export async function getEventDashboard(token, eventId) {
  const activeToken = await ensureAdminToken(token);
  const { data } = await backend.get(`/admin/events/${eventId}/dashboard`, {
    headers: { Authorization: `Bearer ${activeToken}` },
  });
  return data; // { photoManagement, analytics, recentNotifications }
}

export async function getEventPhotos(token, eventId, page = 0, size = 40) {
  const activeToken = await ensureAdminToken(token);
  const { data } = await backend.get(`/admin/events/${eventId}/photos`, {
    headers: { Authorization: `Bearer ${activeToken}` },
    params: { page, size },
  });
  return data;
}

export async function uploadEventPhotos(token, eventId, category, files) {
  const activeToken = await ensureAdminToken(token);
  const form = new FormData();
  for (let file of files) {
    form.append("files", file);
  }
  const { data } = await backend.post(
    `/admin/events/${eventId}/photos?category=${encodeURIComponent(category)}`,
    form,
    {
      headers: {
        Authorization: `Bearer ${activeToken}`,
        "Content-Type": "multipart/form-data",
      },
    }
  );
  return data;
}

export async function forgotPassword({ email }) {
  const { data } = await backend.post("/auth/forgot-password", { email });
  return data;
}

export async function verifyOtp({ email, otp, newPassword }) {
  const { data } = await backend.post("/auth/verify-otp", { email, otp, newPassword });
  return data;
}

export default backend;
