import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { CreateUserDialog } from "./create-user-dialog";
import { UsersTable } from "./users-table";

export default async function UsuariosPage() {
  const currentUser = await requireAdmin();

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      createdAt: true,
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Usuarios</h1>
          <p className="mt-1 text-muted-foreground">
            Gestiona las cuentas de administradores y empleados.
          </p>
        </div>
        <CreateUserDialog />
      </div>

      <UsersTable users={users} currentUserId={currentUser.id} />
    </div>
  );
}
