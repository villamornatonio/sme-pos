import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { requireUser } from "@/lib/authorization";
import { PosTerminal } from "@/components/pos-terminal";

export const dynamic = "force-dynamic";

export default async function PosPage() {
  const [products, settings, user] = await Promise.all([
    prisma.product.findMany({
      where: { active: true, category: { active: true } },
      select: {
        id: true,
        name: true,
        sku: true,
        categoryId: true,
        sellingPrice: true,
        stock: true,
        taxable: true,
        category: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
    getSettings(),
    requireUser(),
  ]);
  return (
    <PosTerminal
      products={products.map((product) => ({
        id: product.id,
        name: product.name,
        sku: product.sku,
        categoryId: product.categoryId,
        category: product.category,
        sellingPrice: product.sellingPrice.toString(),
        stock: product.stock,
        taxable: product.taxable,
      }))}
      settings={settings}
      role={user.role}
    />
  );
}
