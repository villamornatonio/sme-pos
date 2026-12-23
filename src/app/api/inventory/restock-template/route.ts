import { requireAdmin } from "@/lib/authorization";
import { createBulkRestockWorkbook } from "@/lib/bulk-restock";
import { prisma } from "@/lib/prisma";

export async function GET() {
  await requireAdmin();
  const products = await prisma.product.findMany({
    where: { active: true },
    select: { name: true, sku: true, stock: true, minimumStock: true },
    orderBy: { name: "asc" },
  });
  const buffer = await createBulkRestockWorkbook(products);
  return new Response(Buffer.from(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="storepos-bulk-restock-template.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
