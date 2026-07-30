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
  Contact,
  Wallet,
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
  { href: "/caja", label: "Caja", icon: Wallet },
  { href: "/inventario", label: "Inventario", icon: Package },
  { href: "/facturas", label: "Facturas", icon: Receipt },
  { href: "/clientes", label: "Clientes", icon: Contact },
  { href: "/reportes", label: "Reportes", icon: BarChart3, adminOnly: true },
  { href: "/usuarios", label: "Usuarios", icon: Users, adminOnly: true },
];

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Store className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <p className="font-bold tracking-tight">Market Express</p>
        <p className="text-xs text-muted-foreground">Panel de tienda</p>
      </div>
    </div>
  );
}

function UserBadge({ user }: { user: { name: string; role: Role } }) {
  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
        {initials}
      </div>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="text-xs text-muted-foreground">
          {user.role === "ADMIN" ? "Administrador" : "Empleado"}
        </p>
      </div>
    </div>
  );
}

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
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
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
    <div className="flex min-h-screen flex-col bg-muted/30 md:flex-row">
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-card p-4 md:flex">
        <div className="mb-6 px-1">
          <Logo />
        </div>
        <NavLinks role={user.role} />
        <div className="mt-auto space-y-3 border-t pt-4">
          <UserBadge user={user} />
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
        <Logo />
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex w-72 flex-col p-4">
            <SheetTitle className="mb-6">
              <Logo />
            </SheetTitle>
            <NavLinks role={user.role} />
            <div className="mt-auto space-y-3 border-t pt-4">
              <UserBadge user={user} />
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

      <main className="flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
