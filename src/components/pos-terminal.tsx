"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Banknote, CheckCircle2, CircleAlert, CreditCard, Landmark, Loader2, Minus, PackageOpen,
  Plus, Printer, ScanBarcode, Search, ShoppingCart, Trash2, X,
} from "lucide-react";
import { completeSale } from "@/lib/actions/sale-actions";
import { money } from "@/lib/utils";
import type { StoreSettings } from "@/lib/settings";
import type { UserRole } from "@prisma/client";
import { filterProducts, indexProducts } from "@/lib/pos-products";

type PosProduct = {
  id: string;
  name: string;
  sku: string;
  categoryId: string;
  category: { name: string };
  sellingPrice: string;
  stock: number;
  taxable: boolean;
};
type CartItem = PosProduct & { quantity: number };

const payments = [
  { value: "CASH", label: "Cash", icon: Banknote },
  { value: "BANK_TRANSFER", label: "Bank", icon: Landmark },
  { value: "EFTPOS", label: "EFTPOS", icon: CreditCard },
] as const;

export function PosTerminal({
  products,
  settings,
  role,
}: {
  products: PosProduct[];
  settings: StoreSettings;
  role: UserRole;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [method, setMethod] = useState<"CASH" | "BANK_TRANSFER" | "EFTPOS">("CASH");
  const [amountReceived, setAmountReceived] = useState("");
  const [bankReference, setBankReference] = useState("");
  const [notes, setNotes] = useState("");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [error, setError] = useState("");
  const [saleId, setSaleId] = useState<string>();
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [pending, startTransition] = useTransition();
  const deferredQuery = useDeferredValue(query);
  const categories = useMemo(
    () => [...new Map(products.map((product) => [product.categoryId, product.category.name])).entries()],
    [products],
  );
  const indexedProducts = useMemo(() => indexProducts(products), [products]);
  const visibleProducts = useMemo(
    () => filterProducts(indexedProducts, deferredQuery, category),
    [indexedProducts, deferredQuery, category],
  );

  const totals = useMemo(() => {
    const items = cart.map((item) => {
      const raw = Number(item.sellingPrice) * item.quantity;
      const rate = settings.gstEnabled && item.taxable ? settings.gstRate : 0;
      const total = settings.pricesIncludeGst ? raw : raw * (1 + rate);
      const gst = settings.pricesIncludeGst ? total * rate / (1 + rate) : raw * rate;
      const factor = 1 - discountPercent / 100;
      return { subtotal: (total - gst) * factor, gst: gst * factor, total: total * factor };
    });
    return items.reduce((result, item) => ({
      subtotal: result.subtotal + item.subtotal,
      gst: result.gst + item.gst,
      total: result.total + item.total,
    }), { subtotal: 0, gst: 0, total: 0 });
  }, [cart, settings, discountPercent]);
  const change = Math.max(0, Number(amountReceived || 0) - totals.total);

  function add(product: PosProduct) {
    setSaleId(undefined);
    setCart((current) => {
      const item = current.find((candidate) => candidate.id === product.id);
      if (item) return current.map((candidate) => candidate.id === product.id
        ? { ...candidate, quantity: Math.min(candidate.quantity + 1, settings.allowNegativeStock ? 10000 : product.stock) }
        : candidate);
      return [...current, { ...product, quantity: 1 }];
    });
  }
  function setQuantity(productId: string, quantity: number) {
    setCart((current) => current
      .map((item) => item.id === productId
        ? { ...item, quantity: Math.min(quantity, settings.allowNegativeStock ? 10000 : item.stock) }
        : item)
      .filter((item) => item.quantity > 0));
  }
  async function checkout() {
    setError("");
    startTransition(async () => {
      const result = await completeSale({
        idempotencyKey,
        items: cart.map((item) => ({ productId: item.id, quantity: item.quantity })),
        paymentMethod: method,
        amountReceived: method === "CASH" ? Number(amountReceived) : undefined,
        bankReference: method === "BANK_TRANSFER" ? bankReference.trim() || undefined : undefined,
        notes: notes || undefined,
        discountPercent,
      });
      if (!result.success) return setError(result.error);
      setSaleId(result.data.saleId);
      setCart([]);
      setAmountReceived("");
      setNotes("");
      setBankReference("");
      setDiscountPercent(0);
      setIdempotencyKey(crypto.randomUUID());
      router.refresh();
    });
  }

  return (
    <div className="pos-layout mx-auto grid max-w-[1650px] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_410px]">
      <section className="min-w-0">
        {saleId && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#b8e5d3] bg-[#eaf8f1] px-4 py-3 text-[#146f51] shadow-sm">
            <CheckCircle2 size={20} className="shrink-0" />
            <div className="min-w-40 flex-1">
              <p className="text-xs font-bold">Sale completed</p>
              <p className="mt-0.5 text-[10px] text-[#4f8f78]">The order and stock have been saved. You can begin the next sale here.</p>
            </div>
            <Link href={`/sales/${saleId}/receipt`} className="btn btn-primary px-3 py-2"><Printer size={14} /> Receipt</Link>
            <button onClick={() => setSaleId(undefined)} className="rounded-md p-2 text-[#4f8f78] hover:bg-white/60" aria-label="Dismiss sale confirmation"><X size={15} /></button>
          </div>
        )}
        <div className="mb-4 flex items-center justify-between gap-4">
          <div><h1 className="text-[22px] font-bold tracking-[-.03em]">New sale</h1><p className="mt-1 hidden text-[12px] text-[#7d8b84] sm:block">Quick checkout for counter and tablet use.</p></div>
          <span className="status status-green"><span className="h-1.5 w-1.5 rounded-full bg-[#20a274]" /> POS ready</span>
        </div>
        <div className="app-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[#e7ece9] p-3 sm:p-4">
            <span className="field-with-icon has-trailing-action flex-1">
              <ScanBarcode size={17} className="field-icon !text-[#20a274]" aria-hidden="true" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} className="field" placeholder="Scan barcode or search name / SKU" autoFocus />
              {query && <button onClick={() => setQuery("")} className="field-action" aria-label="Clear search"><X size={15} /></button>}
            </span>
            <button className="hidden h-10 items-center gap-2 rounded-lg bg-[#eff7f3] px-3 text-[10px] font-bold text-[#16825d] sm:flex"><Search size={14} /> Search</button>
          </div>
          <div className="flex gap-2 overflow-x-auto px-3 py-3 sm:px-4">
            <button onClick={() => setCategory("all")} className={`shrink-0 rounded-lg px-3.5 py-2 text-[11px] font-bold transition ${category === "all" ? "bg-[#137d5a] text-white shadow-sm" : "bg-[#f2f5f3] text-[#64756c] hover:bg-[#e7efeb]"}`}>All products <span className="ml-1 opacity-70">{products.length}</span></button>
            {categories.map(([id, name]) => (
              <button key={id} onClick={() => setCategory(id)} className={`shrink-0 rounded-lg px-3.5 py-2 text-[11px] font-bold transition ${category === id ? "bg-[#137d5a] text-white shadow-sm" : "bg-[#f2f5f3] text-[#64756c] hover:bg-[#e7efeb]"}`}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="pos-products mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6">
          {visibleProducts.map((product) => (
            <button key={product.id} onClick={() => add(product)} disabled={product.stock < 1 && !settings.allowNegativeStock} className="app-card group relative min-h-[138px] overflow-hidden p-2.5 text-left transition hover:-translate-y-0.5 hover:border-[#7fcbae] hover:shadow-md disabled:hover:translate-y-0">
              <div className="mb-2 flex items-start justify-between gap-1.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[#eff7f3] text-[#19805f]"><PackageOpen size={14} /></span>
                <span className={`status px-1.5 py-0.5 text-[7px] ${product.stock === 0 ? "status-red" : product.stock <= 5 ? "status-amber" : "status-green"}`}>{product.stock === 0 ? "Sold out" : `${product.stock} left`}</span>
              </div>
              <p className="line-clamp-2 min-h-7 text-[11px] font-bold leading-3.5">{product.name}</p>
              <p className="mt-0.5 truncate text-[8px] text-[#8d9993]">{product.sku}</p>
              <div className="mt-2 flex items-center justify-between border-t border-[#edf1ef] pt-2">
                <p className="text-[13px] font-bold text-[#176b50]">{money(product.sellingPrice)}</p>
                <span className="grid h-6 w-6 place-items-center rounded-md bg-[#e8f7f0] text-[#16825d] transition group-hover:bg-[#20a274] group-hover:text-white"><Plus size={12} /></span>
              </div>
            </button>
          ))}
        </div>
        {visibleProducts.length === 0 && <div className="mt-4 app-card flex min-h-48 flex-col items-center justify-center text-center"><PackageOpen className="text-[#99aaa1]" /><p className="mt-3 text-sm font-bold">No products found</p><p className="mt-1 text-xs text-[#87948d]">Try another search or category.</p></div>}
      </section>

      <aside className="pos-order app-card overflow-hidden lg:sticky lg:top-20">
        <div className="flex items-center justify-between bg-[#0d513c] p-4 text-white">
          <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-white/10"><ShoppingCart size={17} /></span><div><h2 className="text-sm font-bold">Current order</h2><p className="mt-0.5 text-[10px] text-white/60">{cart.reduce((sum, item) => sum + item.quantity, 0)} items</p></div></div>
          {cart.length > 0 && <button onClick={() => setCart([])} className="text-[10px] font-semibold text-white/60 hover:text-white">Clear all</button>}
        </div>
        <div className="pos-cart-items max-h-[285px] overflow-y-auto bg-[#fbfcfb] p-3">
          {cart.length === 0 ? <div className="flex min-h-40 flex-col items-center justify-center text-[#9aa79f]"><ShoppingCart size={27} strokeWidth={1.4} /><p className="mt-3 text-xs">Tap a product to add it</p></div> : <div className="space-y-2">{cart.map((item) => (
            <div key={item.id} className="rounded-xl border border-[#e4ebe7] bg-white p-3">
              <div className="flex gap-3"><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{item.name}</p><p className="mt-1 text-[9px] text-[#8a968f]">{money(item.sellingPrice)} each</p></div><button onClick={() => setQuantity(item.id, 0)} className="self-start text-[#b66c6c]" aria-label={`Remove ${item.name}`}><Trash2 size={13} /></button></div>
              <div className="mt-3 flex items-center justify-between"><div className="flex items-center rounded-lg border border-[#dfe8e3] bg-white"><button onClick={() => setQuantity(item.id, item.quantity - 1)} className="p-1.5"><Minus size={12} /></button><input aria-label={`${item.name} quantity`} className="w-8 bg-transparent text-center text-[11px] font-bold outline-none" type="number" min="1" value={item.quantity} onChange={(event) => setQuantity(item.id, Number(event.target.value))} /><button onClick={() => setQuantity(item.id, item.quantity + 1)} className="p-1.5"><Plus size={12} /></button></div><p className="text-xs font-bold">{money(item.quantity * Number(item.sellingPrice))}</p></div>
            </div>
          ))}</div>}
        </div>
        <div className="border-t border-[#e7ece9] p-4">
          <div className="space-y-2 text-[11px]"><div className="flex justify-between text-[#718078]"><span>Subtotal</span><span>{money(totals.subtotal)}</span></div>{settings.gstEnabled && <div className="flex justify-between text-[#718078]"><span>GST ({Math.round(settings.gstRate * 100)}%)</span><span>{money(totals.gst)}</span></div>}<div className="flex justify-between border-t border-dashed border-[#dce5e1] pt-3 text-xl font-bold"><span>Total</span><span className="text-[#147652]">{money(totals.total)}</span></div></div>
          <div className="my-4 h-px bg-[#e8eeeb]" />
          <p className="mb-2 text-[10px] font-bold text-[#53675e]">Payment method</p>
          <div className="grid grid-cols-3 gap-2">{payments.map(({ value, label, icon: Icon }) => <button key={value} onClick={() => setMethod(value)} className={`rounded-lg border p-2.5 text-[9px] font-bold transition ${method === value ? "border-[#20a274] bg-[#eaf8f1] text-[#147652] ring-1 ring-[#20a274]/15" : "border-[#dfe7e3] bg-white text-[#738279] hover:border-[#b8cec4]"}`}><Icon size={16} className="mx-auto mb-1" />{label}</button>)}</div>
          {method === "CASH" && <div className="mt-3 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2"><label><span className="field-label">Amount received</span><input className="field" type="number" min="0" step="0.01" value={amountReceived} onChange={(event) => setAmountReceived(event.target.value)} /></label><div><span className="field-label">Change due</span><div className="field bg-[#f6f8f7] font-bold text-[#16825d]">{money(change)}</div></div></div>}
          {method === "BANK_TRANSFER" && <label className="mt-3 block"><span className="field-label">Bank reference <span className="font-normal text-[#8d9993]">(optional)</span></span><input className="field" value={bankReference} onChange={(event) => setBankReference(event.target.value)} placeholder="Optional" /></label>}
          <label className="mt-3 block"><span className="field-label">Transaction note</span><input className="field" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={settings.requireNotes ? "Required" : "Optional"} /></label>
          {settings.allowDiscounts && <label className="mt-3 block"><span className="field-label">Discount %</span><input className="field" type="number" min="0" max={role === "ADMIN" ? 100 : settings.maxCashierDiscountPercent} step="0.5" value={discountPercent} onChange={(event) => setDiscountPercent(Math.min(role === "ADMIN" ? 100 : settings.maxCashierDiscountPercent, Math.max(0, Number(event.target.value))))} /></label>}
          {error && <div className="mt-3 flex gap-2 rounded-lg bg-red-50 p-2.5 text-[10px] leading-4 text-red-700"><CircleAlert size={14} className="shrink-0" />{error}</div>}
          <button disabled={pending || cart.length === 0 || (method === "CASH" && Number(amountReceived) < totals.total)} onClick={checkout} className="btn btn-primary mt-4 h-12 w-full text-sm">
            {pending ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />}{pending ? "Processing sale..." : `Complete sale · ${money(totals.total)}`}
          </button>
        </div>
      </aside>
    </div>
  );
}
