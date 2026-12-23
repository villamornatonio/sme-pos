"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, Boxes, ChevronLeft, ChevronRight, CircleDollarSign, FileBarChart,
  LayoutDashboard, LogOut, Menu, Package, Settings, ShoppingCart, Tags, Users, X,
} from "lucide-react";
import { useState } from "react";
import { logoutAction } from "@/lib/actions/auth-actions";
import { initials, cn } from "@/lib/utils";
import { PendingButton } from "@/components/ui/pending-button";

type User = { name?: string | null; email?: string | null; role: "ADMIN" | "CASHIER" };

const adminOnly = new Set(["/dashboard", "/products", "/categories", "/inventory", "/reports", "/users", "/settings"]);
const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/pos", label: "New sale", icon: ShoppingCart },
  { href: "/sales", label: "Sales history", icon: CircleDollarSign },
  { href: "/products", label: "Products", icon: Package },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/reports", label: "Reports", icon: FileBarChart },
  { href: "/users", label: "Users", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  user,
  storeName,
}: {
  children: React.ReactNode;
  user: User;
  storeName: string;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const visibleNav = nav.filter((item) => user.role === "ADMIN" || !adminOnly.has(item.href));

  return (
    <div className="min-h-screen bg-[#f6f8f7]">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex flex-col bg-[#092f24] text-white transition-all duration-200",
          collapsed ? "w-[76px]" : "w-[226px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="flex h-16 items-center gap-2 border-b border-white/10 px-4">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#21ad7d]">
            <BarChart3 size={19} />
          </div>
          {!collapsed && <span className="truncate text-sm font-bold">{storeName}</span>}
          <button className="ml-auto lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNav.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? label : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-lg px-3 text-[12px] font-semibold transition-colors",
                  active ? "bg-[#1f9f74] text-white" : "text-white/65 hover:bg-white/7 hover:text-white",
                  collapsed && "justify-center px-0",
                )}
              >
                <Icon size={17} strokeWidth={active ? 2.4 : 2} />
                {!collapsed && <span>{label}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className={cn("mb-3 flex items-center gap-3 px-2", collapsed && "justify-center px-0")}>
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-[10px] font-bold">
              {initials(user.name ?? user.email ?? "U")}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-[11px] font-bold">{user.name}</p>
                <p className="text-[9px] capitalize text-white/45">{user.role.toLowerCase()}</p>
              </div>
            )}
          </div>
          <form action={logoutAction}>
            <PendingButton
              pendingLabel="Signing out..."
              className={cn("flex h-9 w-full items-center gap-3 rounded-lg px-3 text-[11px] font-semibold text-white/55 hover:bg-white/7 hover:text-white", collapsed && "justify-center px-0")}
            >
              <LogOut size={15} /> {!collapsed && "Sign out"}
            </PendingButton>
          </form>
        </div>
      </aside>
      {mobileOpen && <button className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close navigation overlay" />}
      <div className={cn("min-h-screen transition-[margin] duration-200", collapsed ? "lg:ml-[76px]" : "lg:ml-[226px]")}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#e5ebe8] bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button className="rounded-md p-2 text-[#53675e] hover:bg-[#f1f5f3] lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={19} /></button>
            <button className="hidden rounded-md p-2 text-[#53675e] hover:bg-[#f1f5f3] lg:block" onClick={() => setCollapsed(!collapsed)} aria-label="Toggle navigation">
              {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            </button>
            <div className="hidden text-xs text-[#829088] sm:block">Store operations</div>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-[#e8f7f0] px-2.5 py-1 text-[10px] font-bold text-[#19805f]">Live</span>
            <div className="text-right">
              <p className="text-[11px] font-bold">{user.name}</p>
              <p className="text-[9px] text-[#87938d]">{user.role === "ADMIN" ? "Administrator" : "Cashier"}</p>
            </div>
          </div>
        </header>
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
