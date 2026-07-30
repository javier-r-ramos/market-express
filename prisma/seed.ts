import { PrismaClient } from "@prisma/client";
import { nanoid } from "nanoid";

const prisma = new PrismaClient();

const STARTER_CATEGORIES = ["Abarrotes", "Bebidas", "Aseo y limpieza", "Snacks", "Lácteos"];

async function main() {
  for (const name of STARTER_CATEGORIES) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }
  console.log(`Categorías base aseguradas: ${STARTER_CATEGORIES.join(", ")}`);

  const productCount = await prisma.product.count();
  if (productCount > 0) {
    console.log(
      `Ya existen ${productCount} producto(s) en la base de datos; se omite la creación de productos de ejemplo.`
    );
    return;
  }

  const abarrotes = await prisma.category.findUniqueOrThrow({ where: { name: "Abarrotes" } });
  const bebidas = await prisma.category.findUniqueOrThrow({ where: { name: "Bebidas" } });

  await prisma.product.createMany({
    data: [
      {
        name: "Arroz 1kg",
        categoryId: abarrotes.id,
        purchasePrice: 3800,
        salePrice: 5000,
        stock: 20,
        minStock: 5,
        unit: "unidad",
        qrCode: nanoid(10),
      },
      {
        name: "Azúcar 1kg",
        categoryId: abarrotes.id,
        purchasePrice: 1900,
        salePrice: 2500,
        stock: 15,
        minStock: 5,
        unit: "unidad",
        qrCode: nanoid(10),
      },
      {
        name: "Gaseosa 1.5L",
        categoryId: bebidas.id,
        purchasePrice: 4200,
        salePrice: 6000,
        stock: 12,
        minStock: 4,
        unit: "unidad",
        qrCode: nanoid(10),
      },
    ],
  });

  console.log("Productos de ejemplo creados: Arroz 1kg, Azúcar 1kg, Gaseosa 1.5L.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
