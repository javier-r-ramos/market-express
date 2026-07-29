import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { InvoiceDetail } from "./invoice-detail";

export default async function InvoiceDetailPage({
  params,
}: {
  params: { id: string };
}) {
  await requireUser();

  const invoice = await prisma.invoice.findUnique({
    where: { id: params.id },
    include: {
      items: { orderBy: { id: "asc" } },
      user: { select: { name: true } },
    },
  });

  if (!invoice) notFound();

  const products = await prisma.product.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <InvoiceDetail
      invoice={{
        id: invoice.id,
        supplierName: invoice.supplierName,
        invoiceDate: invoice.invoiceDate ? invoice.invoiceDate.toISOString().slice(0, 10) : null,
        imageUrl: invoice.imageUrl,
        ocrRawText: invoice.ocrRawText,
        status: invoice.status,
        total: invoice.total ? Number(invoice.total) : null,
        registeredBy: invoice.user.name,
        items: invoice.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitCost: Number(item.unitCost),
          subtotal: Number(item.subtotal),
        })),
      }}
      products={products}
    />
  );
}
