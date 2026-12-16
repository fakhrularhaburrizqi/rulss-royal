import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

import { DashboardNavigation } from "@/app/dashboard/components/DashboardNavigation";
import type { DashboardContextResult } from "@/lib/dashboard/context";
import type { RoleKey } from "@/lib/auth/roles";

const outlet = { id: "outlet-1", name: "Outlet 1", code: "O1" };

function selectedResolution(
  capabilities: {
    canViewCatalog: boolean;
    canManageCatalog: boolean;
    canViewTables: boolean;
    canManageTables: boolean;
    canViewOrders?: boolean;
    canViewReservations?: boolean;
  },
  role: RoleKey | null = "OWNER"
): DashboardContextResult {
  return { kind: "selected", outlet, outlets: [outlet], capabilities, role };
}

const fullCapabilities = {
  canViewCatalog: true,
  canManageCatalog: true,
  canViewTables: true,
  canManageTables: true,
};

describe("DashboardNavigation menu readiness", () => {
  it("renders Menu, Kategori, and Meja as live outlet links while authorized", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution(fullCapabilities)}
        currentPath="/dashboard"
      />
    );

    const menuLink = screen.getByRole("link", { name: "Menu" });
    expect(menuLink).toHaveAttribute("href", "/dashboard/menu?outlet=outlet-1");

    const kategoriLink = screen.getByRole("link", { name: "Kategori" });
    expect(kategoriLink).toHaveAttribute("href", "/dashboard/kategori?outlet=outlet-1");

    const mejaLink = screen.getByRole("link", { name: "Meja" });
    expect(mejaLink).toHaveAttribute("href", "/dashboard/meja?outlet=outlet-1");

    expect(screen.queryByText("Segera tersedia")).not.toBeInTheDocument();
  });

  it("keeps Kategori, Menu, and Meja links free of the coming-soon badge", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution(fullCapabilities)}
        currentPath="/dashboard"
      />
    );

    const menuLi = screen.getByRole("link", { name: "Menu" }).closest("li") as HTMLElement;
    const kategoriLi = screen.getByRole("link", { name: "Kategori" }).closest("li") as HTMLElement;
    const mejaLi = screen.getByRole("link", { name: "Meja" }).closest("li") as HTMLElement;

    expect(within(menuLi).queryByText("Segera tersedia")).not.toBeInTheDocument();
    expect(within(kategoriLi).queryByText("Segera tersedia")).not.toBeInTheDocument();
    expect(within(mejaLi).queryByText("Segera tersedia")).not.toBeInTheDocument();
  });

  it("hides Menu and Kategori when canViewCatalog is false", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution({ ...fullCapabilities, canViewCatalog: false })}
        currentPath="/dashboard"
      />
    );

    expect(screen.queryByRole("link", { name: "Menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Kategori" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Meja" })).toBeInTheDocument();
  });

  it("hides Meja when canViewTables is false", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution({ ...fullCapabilities, canViewTables: false })}
        currentPath="/dashboard"
      />
    );

    expect(screen.queryByRole("link", { name: "Meja" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Menu" })).toBeInTheDocument();
  });

  it("renders Laporan as a live outlet link when canViewOrders is true", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution({ ...fullCapabilities, canViewOrders: true })}
        currentPath="/dashboard"
      />
    );

    expect(screen.getByRole("link", { name: "Laporan" })).toHaveAttribute(
      "href",
      "/dashboard/laporan?outlet=outlet-1"
    );
    expect(screen.queryByText("Segera tersedia")).not.toBeInTheDocument();
  });

  it("hides Laporan when canViewOrders is false", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution({ ...fullCapabilities, canViewOrders: false })}
        currentPath="/dashboard"
      />
    );

    expect(screen.queryByRole("link", { name: "Laporan" })).not.toBeInTheDocument();
  });

  it("renders Reservasi as a live outlet link when canViewReservations is true", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution({ ...fullCapabilities, canViewReservations: true })}
        currentPath="/dashboard"
      />
    );

    expect(screen.getByRole("link", { name: "Reservasi" })).toHaveAttribute(
      "href",
      "/dashboard/reservasi?outlet=outlet-1"
    );
    expect(screen.queryByText("Segera tersedia")).not.toBeInTheDocument();
  });

  it("hides Reservasi when canViewReservations is false", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution({ ...fullCapabilities, canViewReservations: false })}
        currentPath="/dashboard"
      />
    );

    expect(screen.queryByRole("link", { name: "Reservasi" })).not.toBeInTheDocument();
  });

  it("renders Dashboard and Staf outside a selected context for the owner", () => {
    render(
      <DashboardNavigation
        resolution={{ kind: "selection-required", outlets: [outlet], role: "OWNER" }}
        currentPath="/dashboard"
      />
    );

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", "/dashboard");
    expect(links[1]).toHaveAttribute("href", "/dashboard/staf");
    expect(screen.queryByRole("link", { name: "Menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Meja" })).not.toBeInTheDocument();
  });

  it("marks the Menu link with aria-current on the menu page", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution(fullCapabilities)}
        currentPath="/dashboard/menu"
      />
    );

    expect(screen.getByRole("link", { name: "Menu" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Kategori" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });
});

describe("DashboardNavigation role visibility", () => {
  const staffCapabilities = {
    ...fullCapabilities,
    canViewOrders: true,
    canViewReservations: true,
  };

  it("shows Staf only for the owner role", () => {
    const { unmount } = render(
      <DashboardNavigation
        resolution={selectedResolution(staffCapabilities, "OWNER")}
        currentPath="/dashboard"
      />
    );
    expect(screen.getByRole("link", { name: "Staf" })).toHaveAttribute(
      "href",
      "/dashboard/staf?outlet=outlet-1"
    );
    unmount();

    render(
      <DashboardNavigation
        resolution={selectedResolution(staffCapabilities, "KASIR")}
        currentPath="/dashboard"
      />
    );
    expect(screen.queryByRole("link", { name: "Staf" })).not.toBeInTheDocument();
  });

  it("keeps the kasir workspace visible for KASIR and hides owner-only pages", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution(staffCapabilities, "KASIR")}
        currentPath="/dashboard/kasir"
      />
    );

    expect(screen.getByRole("link", { name: "Kasir" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pesanan" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Meja" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Kategori" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Menu" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Laporan" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "KDS Dapur" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Staf" })).not.toBeInTheDocument();
  });

  it("keeps the kitchen workspace visible for DAPUR and hides kasir pages", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution(staffCapabilities, "DAPUR")}
        currentPath="/dashboard/kds"
      />
    );

    expect(screen.getByRole("link", { name: "KDS Dapur" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pesanan" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Kasir" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Meja" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Reservasi" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Staf" })).not.toBeInTheDocument();
  });

  it("falls back to capability-only filtering when the role is unknown", () => {
    render(
      <DashboardNavigation
        resolution={selectedResolution(staffCapabilities, null)}
        currentPath="/dashboard"
      />
    );

    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Staf" })).toBeInTheDocument();
  });
});
