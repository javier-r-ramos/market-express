"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ShoppingCart,
  Package,
  Receipt,
  BarChart3,
  Users,
  LogOut,
  Menu,
  Store,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { Role } from "@prisma/client";

type NavItem = {
  href: string;
  label: string;
  icon: typeof ShoppingCart;
  adminOnly?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/ventas", label: "Ventas", icon: ShoppingCart },
  { href: "/inventario", label: "Inventario", icon: Package },
  { href: "/facturas", label: "Facturas", icon: Receipt },
  { href: "/reportes", label: "Reportes", icon: BarChart3, adminOnly: true },
  { href: "/usuarios", label: "Usuarios", icon: Users, adminOnly: true },
];

function NavLinks({
  role,
  onNavigate,
}: {
  role: Role;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.filter((item) => !item.adminOnly || role === "ADMIN").map(
        (item) => {
          const Icon = item.icon;
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        }
      )}
    </nav>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: { name: string; role: Role };
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="hidden w-64 shrink-0 border-r bg-card p-4 md:flex md:flex-col">
        <div className="mb-6 flex items-center gap-2 px-2">
          <Store className="h-5 w-5" />
          <span className="font-semibold">Market Express</span>
        </div>
        <NavLinks role={user.role} />
        <div className="mt-auto space-y-2 border-t pt-4">
          <p className="truncate px-2 text-sm text-muted-foreground">
            {user.name} · {user.role === "ADMIN" ? "Administrador" : "Empleado"}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            <LogOut className="h-4 w-4" />
            Cerrar sesión
          </Button>
        </div>
      </aside>

      <header className="flex items-center justify-between border-b bg-card p-3 md:hidden">
        <div className="flex items-center gap-2">
          <Store className="h-5 w-5" />
          <span className="font-semibold">Market Express</span>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-4">
            <SheetTitle className="mb-4 flex items-center gap-2">
              <Store className="h-5 w-5" />
              Market Express
            </SheetTitle>
            <NavLinks role={user.role} />
            <div className="mt-6 space-y-2 border-t pt-4">
              <p className="truncate px-2 text-sm text-muted-foreground">
                {user.name} ·{" "}
                {user.role === "ADMIN" ? "Administrador" : "Empleado"}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2"
                onClick={() => signOut({ callbackUrl: "/login" })}
              >
                <LogOut className="h-4 w-4" />
                Cerrar sesión
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </header>

      <main className="flex-1 overflow-x-hidden p-4 md:p-6">{children}</main>
    </div>
  );
}
