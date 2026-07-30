"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toggleUserActive } from "@/server/actions/auth";

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "EMPLEADO";
  active: boolean;
  createdAt: Date;
};

export function UsersTable({
  users,
  currentUserId,
}: {
  users: UserRow[];
  currentUserId: string;
}) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleToggle(user: UserRow) {
    setPendingId(user.id);
    startTransition(async () => {
      const result = await toggleUserActive(user.id, !user.active);
      if (!result.success) {
        toast.error(result.error);
      } else {
        toast.success(
          user.active ? "Usuario desactivado" : "Usuario activado"
        );
      }
      setPendingId(null);
    });
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Usuario</TableHead>
            <TableHead className="hidden sm:table-cell">Rol</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <p className="font-medium leading-tight">{user.name}</p>
                <p className="text-xs text-muted-foreground">{user.email}</p>
                <Badge
                  variant={user.role === "ADMIN" ? "default" : "secondary"}
                  className="mt-1 sm:hidden"
                >
                  {user.role === "ADMIN" ? "Administrador" : "Empleado"}
                </Badge>
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
                  {user.role === "ADMIN" ? "Administrador" : "Empleado"}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant={user.active ? "success" : "destructive"}>
                  {user.active ? "Activo" : "Inactivo"}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={user.id === currentUserId || isPending}
                  onClick={() => handleToggle(user)}
                >
                  {pendingId === user.id
                    ? "Guardando..."
                    : user.active
                      ? "Desactivar"
                      : "Activar"}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
