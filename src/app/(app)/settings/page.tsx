import { Building2, CreditCard, LockKeyhole, Package, ReceiptText, Save, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/authorization";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/page-header";
import { ActionForm } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { saveSettings } from "@/lib/actions/admin-actions";

function BooleanSetting({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-lg border border-[#e5ebe8] px-3 py-2.5 text-xs font-semibold">
      {label}<span><input type="hidden" name={name} value="false" /><input type="checkbox" name={name} value="true" defaultChecked={checked} className="h-4 w-4 accent-[#20a274]" /></span>
    </label>
  );
}

function Section({ icon: Icon, title, subtitle, children }: { icon: typeof Building2; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="app-card p-5">
      <div className="mb-5 flex items-start gap-3"><span className="rounded-lg bg-[#e7f6ef] p-2 text-[#16825d]"><Icon size={17} /></span><div><h2 className="text-sm font-bold">{title}</h2><p className="mt-1 text-[10px] text-[#8a968f]">{subtitle}</p></div></div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getSettings();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Settings" description="Store-wide configuration stored securely in PostgreSQL." />
      <ActionForm action={saveSettings} className="space-y-5">
        <Section icon={Building2} title="Store details" subtitle="Used throughout the application and printed receipts.">
          <Field label="Store name"><input className="field" name="storeName" defaultValue={settings.storeName} required /></Field>
          <Field label="Logo URL"><input className="field" name="logoUrl" type="url" defaultValue={settings.logoUrl} /></Field>
          <Field label="Street address"><input className="field" name="address" defaultValue={settings.address} /></Field>
          <Field label="City"><input className="field" name="city" defaultValue={settings.city} /></Field>
          <Field label="Postal code"><input className="field" name="postalCode" defaultValue={settings.postalCode} /></Field>
          <Field label="Country"><input className="field" name="country" defaultValue={settings.country} /></Field>
          <Field label="Phone"><input className="field" name="phone" defaultValue={settings.phone} /></Field>
          <Field label="Email"><input className="field" name="email" type="email" defaultValue={settings.email} /></Field>
          <Field label="GST number"><input className="field" name="gstNumber" defaultValue={settings.gstNumber} /></Field>
        </Section>
        <Section icon={CreditCard} title="Tax settings" subtitle="Saved as a snapshot on every new sale.">
          <BooleanSetting name="gstEnabled" label="GST enabled" checked={settings.gstEnabled} />
          <BooleanSetting name="pricesIncludeGst" label="Product prices include GST" checked={settings.pricesIncludeGst} />
          <Field label="GST rate (0.15 = 15%)"><input className="field" name="gstRate" type="number" min="0" max="1" step="0.0001" defaultValue={settings.gstRate} /></Field>
          <Field label="Currency code"><input className="field uppercase" name="currency" minLength={3} maxLength={3} defaultValue={settings.currency} /></Field>
        </Section>
        <Section icon={ReceiptText} title="Receipt settings" subtitle="Configure printed customer receipts.">
          <Field label="Paper size"><select className="field" name="receiptPaperSize" defaultValue={settings.receiptPaperSize}><option value="58mm">58mm</option><option value="80mm">80mm</option></select></Field>
          <BooleanSetting name="showLogo" label="Show store logo" checked={settings.showLogo} />
          <BooleanSetting name="showAddress" label="Show store address" checked={settings.showAddress} />
          <BooleanSetting name="showPhone" label="Show phone number" checked={settings.showPhone} />
          <BooleanSetting name="showGstBreakdown" label="Show GST breakdown" checked={settings.showGstBreakdown} />
          <BooleanSetting name="showCashier" label="Show cashier name" checked={settings.showCashier} />
          <Field label="Footer message" className="sm:col-span-2"><textarea className="field min-h-20" name="receiptFooter" defaultValue={settings.receiptFooter} /></Field>
        </Section>
        <Section icon={Package} title="Inventory settings" subtitle="Defaults for catalogued stock controls.">
          <Field label="Default low-stock threshold"><input className="field" name="defaultMinimumStock" type="number" min="0" defaultValue={settings.defaultMinimumStock} /></Field>
          <BooleanSetting name="allowNegativeStock" label="Allow negative stock" checked={settings.allowNegativeStock} />
        </Section>
        <Section icon={ShieldCheck} title="Sales & security" subtitle="Transaction controls and application safety options.">
          <Field label="Transaction prefix"><input className="field" name="transactionPrefix" defaultValue={settings.transactionPrefix} required /></Field>
          <BooleanSetting name="allowDiscounts" label="Allow discounts" checked={settings.allowDiscounts} />
          <Field label="Maximum cashier discount (%)"><input className="field" name="maxCashierDiscountPercent" type="number" min="0" max="100" step="0.5" defaultValue={settings.maxCashierDiscountPercent} /></Field>
          <BooleanSetting name="allowRefunds" label="Allow refunds" checked={settings.allowRefunds} />
          <BooleanSetting name="requireNotes" label="Require transaction notes" checked={settings.requireNotes} />
          <div className="flex items-center gap-2 rounded-lg bg-[#f5f8f6] p-3 text-[10px] leading-5 text-[#718078] sm:col-span-2"><LockKeyhole size={15} className="shrink-0" /> Sessions use secure, signed cookies. User access remains server-enforced; inactive accounts lose access immediately.</div>
        </Section>
        <div className="sticky bottom-4 flex justify-end"><button className="btn btn-primary shadow-lg shadow-emerald-900/10"><Save size={15} /> Save settings</button></div>
      </ActionForm>
    </div>
  );
}
