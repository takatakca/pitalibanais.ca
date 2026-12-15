import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Route as PasswordRoute } from "@/routes/account_.forgot-password";
import { Route as HelpRoute } from "@/routes/help";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("@/components/layout/ppp-header", () => ({ PPPHeader: () => null }));
vi.mock("@/components/layout/ppp-footer", () => ({ PPPFooter: () => null }));
vi.mock("@/components/layout/location-sheet", () => ({ LocationSheet: () => null }));
vi.mock("@/components/layout/order-sheet", () => ({ OrderSheet: () => null }));
vi.mock("@/components/layout/mobile-order-bar", () => ({ MobileOrderBar: () => null }));
vi.mock("@/components/search/search-overlay", () => ({ SearchOverlay: () => null }));
vi.mock("@/components/account/auth-shell", () => ({
  AuthShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("./repositories", () => ({ backendEnabled: false, authRepository: {} }));
const locale = vi.hoisted(() => ({ index: 0 }));
vi.mock("@/context/ppp-store", () => ({
  usePPP: () => ({
    t: (...choices: string[]) => choices[locale.index],
    tr: (key: string) => key,
  }),
}));

describe("guest help when PPP accounts are disabled", () => {
  it.each([
    [0, "Order as a guest", "Get order help"],
    [1, "Commander sans compte", "Aide pour une commande"],
    [2, "Pedir sin cuenta", "Ayuda con un pedido"],
  ] as const)(
    "offers guest paths for locale %i without a dead form or password link",
    async (index, order, support) => {
      locale.index = index;
      const Password = PasswordRoute.options.component!;
      const Help = HelpRoute.options.component!;
      await Promise.all([Password.preload?.(), Help.preload?.()]);
      const fallback = renderToStaticMarkup(<Password />);
      const help = renderToStaticMarkup(<Help />);
      for (const page of [fallback, help]) {
        expect(page).toContain('href="/order"');
        expect(page).toContain(order);
        expect(page).toContain('href="/support"');
        expect(page).not.toMatch(/<form|<input|href="\/account|help\.accountHelp/);
      }
      expect(fallback).toContain(support);
    },
  );
});
