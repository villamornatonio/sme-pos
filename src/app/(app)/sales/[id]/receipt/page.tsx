import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { money } from "@/lib/utils";
import { PrintButton } from "@/components/print-button";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) throw new Error("Authentication required.");
  const { id } = await params;
  const [sale, settings] = await Promise.all([
    prisma.sale.findUnique({
      where: { id, ...(session.user.role === "CASHIER" ? { userId: session.user.id } : {}) },
      include: {
        user: { select: { name: true } },
        items: true,
        payment: true,
      },
    }),
    getSettings(),
  ]);
  if (!sale) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-5 flex items-center justify-between">
        <Link href={`/sales/${sale.id}`} className="flex items-center gap-2 text-xs font-bold text-[#718078]"><ArrowLeft size={14} /> Sale details</Link>
        <PrintButton />
      </div>
      <article className="receipt-paper mx-auto border border-[#dfe5e2] p-6 shadow-sm" style={{ maxWidth: settings.receiptPaperSize === "58mm" ? "58mm" : "80mm", fontSize: settings.receiptPaperSize === "58mm" ? "10px" : "12px" }}>
        <header className="text-center">
          {settings.showLogo && settings.logoUrl && (
            // Remote store logos are configured at runtime, so Next Image cannot know their host at build time.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.logoUrl} alt={`${settings.storeName} logo`} className="mx-auto mb-2 max-h-14 object-contain" />
          )}
          <h1 className="text-[1.4em] font-bold uppercase">{settings.storeName}</h1>
          {settings.showAddress && settings.address && <p className="mt-1 whitespace-pre-line">{[settings.address, settings.city, settings.postalCode, settings.country].filter(Boolean).join(", ")}</p>}
          {settings.showPhone && settings.phone && <p>{settings.phone}</p>}
          {settings.email && <p>{settings.email}</p>}
          {sale.gstEnabled && settings.gstNumber && <p>GST No: {settings.gstNumber}</p>}
          {sale.status !== "COMPLETED" && <p className="mt-2 border-y border-black py-1 font-bold">{sale.status}</p>}
        </header>
        <div className="my-4 border-t border-dashed border-black" />
        <div className="space-y-1">
          <div className="flex justify-between gap-2"><span>Transaction</span><span>{sale.transactionNo}</span></div>
          <div className="flex justify-between gap-2"><span>Date</span><span>{format(sale.completedAt, "dd/MM/yy HH:mm")}</span></div>
          {settings.showCashier && <div className="flex justify-between gap-2"><span>Cashier</span><span>{sale.user.name}</span></div>}
        </div>
        <div className="my-4 border-t border-dashed border-black" />
        <div className="space-y-3">{sale.items.map((item) => <div key={item.id}><div className="font-bold">{item.productName}</div><div className="flex justify-between"><span>{item.quantity} x {money(Number(item.unitPrice))}</span><span>{money(Number(item.lineTotal))}</span></div></div>)}</div>
        <div className="my-4 border-t border-dashed border-black" />
        <div className="space-y-1">{Number(sale.discountAmount) > 0 && <div className="flex justify-between"><span>Discount ({Number(sale.discountPercent)}%)</span><span>-{money(Number(sale.discountAmount))}</span></div>}<div className="flex justify-between"><span>Subtotal</span><span>{money(Number(sale.subtotal))}</span></div>{sale.gstEnabled && settings.showGstBreakdown && <div className="flex justify-between"><span>GST ({Number(sale.gstRate) * 100}% {sale.pricesIncludeGst ? "incl." : "excl."})</span><span>{money(Number(sale.gst))}</span></div>}<div className="flex justify-between border-y border-black py-2 text-[1.2em] font-bold"><span>TOTAL</span><span>{money(Number(sale.total))}</span></div></div>
        <div className="mt-3 space-y-1"><div className="flex justify-between capitalize"><span>{sale.payment?.method.replace("_", " ").toLowerCase()}</span><span>{money(Number(sale.payment?.amountReceived ?? sale.total))}</span></div>{sale.payment?.method === "CASH" && <div className="flex justify-between"><span>Change</span><span>{money(Number(sale.payment.changeDue))}</span></div>}{sale.payment?.bankReference && <div><span>Reference: {sale.payment.bankReference}</span></div>}</div>
        <footer className="mt-6 text-center whitespace-pre-wrap">{settings.receiptFooter}</footer>
      </article>
    </div>
  );
}
