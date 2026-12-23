import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import App from "../App";

describe("Dashboard", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (media: string) => ({ media, matches: true, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    render(<App />);
  });

  test("service search ignores upper and lower case, and says when nothing matches", () => {
    const search = screen.getByPlaceholderText("search...");
    fireEvent.change(search, { target: { value: " API" } });
    expect(screen.getAllByText("api-gateway").length).toBeGreaterThan(0);
    expect(screen.queryByText("postgres-main")).toBeNull();
    fireEvent.change(search, { target: { value: "nothing" } });
    expect(screen.getByText("No services match")).toBeInTheDocument();
  });

  test("the error rate is called stable only when it has not changed", () => {
    const card = () => screen.getByText(/Error Rate/).closest(".ascii-stat")!.textContent!;
    expect(card()).toContain("0% stable");
    for (const environment of ["staging", "development"]) {
      fireEvent.click(screen.getByText(/production|staging/, { selector: "[aria-haspopup=listbox]" }));
      fireEvent.click(screen.getByRole("option", { name: new RegExp(environment) }));
      expect(card()).toMatch(/▲ \+[\d.]+% from last hour/);
    }
  });

  test("the shortcuts listed at the bottom work, except while typing", () => {
    expect(document.querySelector(".dash-kbd-hints")).not.toHaveTextContent(/refresh|help/);
    fireEvent.keyDown(screen.getByPlaceholderText("search..."), { key: "d" });
    expect(screen.queryByRole("dialog", { name: "New Deployment" })).toBeNull();
    fireEvent.keyDown(document.body, { key: "r", metaKey: true });
    expect(screen.queryByText(/Rolling back/)).toBeNull();
    fireEvent.keyDown(document.body, { key: "r" });
    expect(screen.getAllByText(/Rolling back/).length).toBeGreaterThan(0);
    fireEvent.keyDown(document.body, { key: "d" });
    expect(screen.getByRole("dialog", { name: "New Deployment" })).toBeInTheDocument();
  });
});
