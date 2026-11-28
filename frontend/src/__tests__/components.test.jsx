// Vitest + Testing Library global setup
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

// ── minimal stubs for browser APIs used in components ─────────────────────
global.URL.createObjectURL = vi.fn(() => "blob:fake-url");
global.URL.revokeObjectURL = vi.fn();
// Stub IntersectionObserver (used by PhotoGrid for lazy loading)
// Must be a proper constructor (use class syntax)
global.IntersectionObserver = class {
  constructor(callback) { this._callback = callback; }
  observe() {}
  unobserve() {}
  disconnect() {}
};

// ─────────────────────────────────────────────────────────────────────────────
// 1.  PhotoGrid
// ─────────────────────────────────────────────────────────────────────────────
vi.mock("../components/PhotoLightbox.jsx", () => ({ default: () => null }));

import PhotoGrid from "../components/PhotoGrid.jsx";

describe("PhotoGrid", () => {
  const photos = [
    { id: "p1", thumbnailUrl: "/t/p1.jpg", fullUrl: "/f/p1.jpg", category: "Ceremony" },
    { id: "p2", thumbnailUrl: "/t/p2.jpg", fullUrl: "/f/p2.jpg", category: "Reception" },
  ];

  it("renders a card for each photo", () => {
    const { container } = render(
      <PhotoGrid
        photos={photos}
        selected={new Set()}
        isSelectMode={false}
        likedPhotos={new Set()}
        onToggleSelect={vi.fn()}
        onToggleLike={vi.fn()}
        onOpen={vi.fn()}
        hasMore={false}
      />
    );
    // images have alt="" → role="presentation"; query by tag name
    const imgs = container.querySelectorAll("img");
    expect(imgs.length).toBeGreaterThanOrEqual(2);
    expect(imgs[0].getAttribute("src")).toBe("/t/p1.jpg");
    expect(imgs[1].getAttribute("src")).toBe("/t/p2.jpg");
  });

  it("renders nothing / empty state when photos array is empty", () => {
    const { container } = render(
      <PhotoGrid
        photos={[]}
        selected={new Set()}
        isSelectMode={false}
        likedPhotos={new Set()}
        onToggleSelect={vi.fn()}
        onToggleLike={vi.fn()}
        onOpen={vi.fn()}
        hasMore={false}
      />
    );
    expect(container.querySelectorAll("img").length).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2.  CategoryFilter — props: { categories, active, onChange }
// ─────────────────────────────────────────────────────────────────────────────
import CategoryFilter from "../components/CategoryFilter.jsx";

describe("CategoryFilter", () => {
  // CategoryFilter prepends "My Photos" internally, so we pass raw categories
  const categories = ["Ceremony", "Reception"];

  it("renders all category buttons (including the prepended 'My Photos')", () => {
    render(
      <CategoryFilter
        categories={categories}
        active="My Photos"
        onChange={vi.fn()}
      />
    );
    expect(screen.getByText("My Photos")).toBeInTheDocument();
    expect(screen.getByText("Ceremony")).toBeInTheDocument();
    expect(screen.getByText("Reception")).toBeInTheDocument();
  });

  it("calls onChange with the clicked category", () => {
    const onChange = vi.fn();
    render(
      <CategoryFilter
        categories={categories}
        active="My Photos"
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByText("Ceremony"));
    expect(onChange).toHaveBeenCalledWith("Ceremony");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3.  DownloadBar — props: { selectedCount, totalCount, onDownloadSelected, onDownloadAll, downloading }
// ─────────────────────────────────────────────────────────────────────────────
import DownloadBar from "../components/DownloadBar.jsx";

describe("DownloadBar", () => {
  it("shows selection count in the button/text", () => {
    render(
      <DownloadBar
        selectedCount={3}
        totalCount={10}
        onDownloadSelected={vi.fn()}
        onDownloadAll={vi.fn()}
        downloading={false}
      />
    );
    expect(screen.getByText(/3 photos selected/i)).toBeInTheDocument();
  });

  it("calls onDownloadSelected when selectedCount > 0 and button is clicked", () => {
    const onDownloadSelected = vi.fn();
    render(
      <DownloadBar
        selectedCount={2}
        totalCount={10}
        onDownloadSelected={onDownloadSelected}
        onDownloadAll={vi.fn()}
        downloading={false}
      />
    );
    const btn = screen.getByRole("button");
    fireEvent.click(btn);
    expect(onDownloadSelected).toHaveBeenCalled();
  });

  it("calls onDownloadAll when selectedCount is 0", () => {
    const onDownloadAll = vi.fn();
    render(
      <DownloadBar
        selectedCount={0}
        totalCount={5}
        onDownloadSelected={vi.fn()}
        onDownloadAll={onDownloadAll}
        downloading={false}
      />
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onDownloadAll).toHaveBeenCalled();
  });
});
