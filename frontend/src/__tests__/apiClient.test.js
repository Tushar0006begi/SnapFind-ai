/**
 * Unit tests for the API client helper functions (api/client.js).
 * All axios calls are mocked — no real network hits.
 *
 * Uses vi.hoisted() so the mock instance is accessible inside vi.mock() factory.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── hoist the mock instance so it is defined before vi.mock() runs ─────────
const { mockGet, mockPost } = vi.hoisted(() => {
  return {
    mockGet: vi.fn(),
    mockPost: vi.fn(),
  };
});

vi.mock("axios", () => {
  const mockInstance = {
    get: mockGet,
    post: mockPost,
    interceptors: { response: { use: vi.fn() } },
  };
  return {
    default: {
      create: vi.fn(() => mockInstance),
      post: vi.fn(),
    },
  };
});

// import AFTER mocks are established
import {
  getEventByCustomUrl,
  getPublicEventPhotos,
  loginAdmin,
  forgotPassword,
  verifyOtp,
} from "../api/client.js";

describe("API client - getEventByCustomUrl", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it("calls GET /events/:slug and returns data", async () => {
    const fakeEvent = { id: "evt-1", name: "My Wedding", customUrl: "my-wedding" };
    mockGet.mockResolvedValueOnce({ data: fakeEvent });

    const result = await getEventByCustomUrl("my-wedding");

    expect(mockGet).toHaveBeenCalledWith("/events/my-wedding");
    expect(result).toEqual(fakeEvent);
  });

  it("propagates errors from axios", async () => {
    mockGet.mockRejectedValueOnce(new Error("Network error"));
    await expect(getEventByCustomUrl("bad-slug")).rejects.toThrow("Network error");
  });
});

describe("API client - getPublicEventPhotos", () => {
  beforeEach(() => { mockGet.mockReset(); mockPost.mockReset(); });

  it("calls GET /guest/events/:slug/photos", async () => {
    const photos = [{ id: "p1", thumbnailUrl: "/t/p1.jpg" }];
    mockGet.mockResolvedValueOnce({ data: photos });

    const result = await getPublicEventPhotos("my-wedding");

    expect(mockGet).toHaveBeenCalledWith("/guest/events/my-wedding/photos");
    expect(result).toEqual(photos);
  });
});

describe("API client - loginAdmin", () => {
  beforeEach(() => { mockGet.mockReset(); mockPost.mockReset(); });

  it("calls POST /auth/login and returns auth data", async () => {
    const authData = { token: "jwt123", email: "admin@test.com", name: "Admin" };
    mockPost.mockResolvedValueOnce({ data: authData });

    const result = await loginAdmin({ email: "admin@test.com", password: "pass" });

    expect(mockPost).toHaveBeenCalledWith(
      "/auth/login",
      { email: "admin@test.com", password: "pass" }
    );
    expect(result.token).toBe("jwt123");
  });
});

describe("API client - forgotPassword", () => {
  beforeEach(() => { mockGet.mockReset(); mockPost.mockReset(); });

  it("calls POST /auth/forgot-password with email", async () => {
    mockPost.mockResolvedValueOnce({ data: { message: "OTP sent if account exists" } });

    const result = await forgotPassword({ email: "user@test.com" });

    expect(mockPost).toHaveBeenCalledWith(
      "/auth/forgot-password",
      { email: "user@test.com" }
    );
    expect(result.message).toBe("OTP sent if account exists");
  });
});

describe("API client - verifyOtp", () => {
  beforeEach(() => { mockGet.mockReset(); mockPost.mockReset(); });

  it("calls POST /auth/verify-otp with correct payload", async () => {
    mockPost.mockResolvedValueOnce({ data: { message: "Password reset successful" } });

    const result = await verifyOtp({ email: "user@test.com", otp: "123456", newPassword: "newpass1" });

    expect(mockPost).toHaveBeenCalledWith(
      "/auth/verify-otp",
      { email: "user@test.com", otp: "123456", newPassword: "newpass1" }
    );
    expect(result.message).toBe("Password reset successful");
  });
});
