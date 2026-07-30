import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { CustomersClient } from "./customers-client";

export default async function ClientesPage() {
  await requireUser();

  const customers = await prisma.customer.findMany({
    orderBy: { name: "asc" },
  });

  return (
    <CustomersClient
      customers={customers.map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        balance: Number(c.balance),
        active: c.active,
      }))}
    />
  );
}
