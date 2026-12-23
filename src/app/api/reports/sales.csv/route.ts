import { requireAdmin } from "@/lib/authorization";
import { csvNumber, csvText } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  await requireAdmin();
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const sales = await prisma.sale.findMany({
    where: {
      completedAt: {
        ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
        ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
      },
    },
    include: { user: true, payment: true },
    orderBy: { completedAt: "desc" },
  });
  const header = ["Transaction", "Date", "Status", "Cashier", "Payment method", "Subtotal", "GST", "Total", "Bank reference"];
  const rows = sales.map((sale) => [
    csvText(sale.transactionNo),
    csvText(sale.completedAt.toISOString()),
    csvText(sale.status),
    csvText(sale.user.name),
    csvText(sale.payment?.method),
    csvNumber(sale.subtotal.toString()),
    csvNumber(sale.gst.toString()),
    csvNumber(sale.total.toString()),
    csvText(sale.payment?.bankReference),
  ].join(","));
  return new Response([header.map(csvText).join(","), ...rows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sales-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
