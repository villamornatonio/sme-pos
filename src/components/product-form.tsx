"use client";

import { Save } from "lucide-react";
import { ActionForm } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";
import { saveProduct } from "@/lib/actions/product-actions";

type Category = { id: string; name: string };
type Product = {
  id: string; name: string; sku: string; barcode: string | null; description: string | null;
  categoryId: string; costPrice: string; sellingPrice: string;
  stock: number; minimumStock: number; taxable: boolean; active: boolean;
};

export function ProductForm({ categories, product }: { categories: Category[]; product?: Product }) {
  return (
    <ActionForm action={saveProduct} className="space-y-4">
      {product && <input type="hidden" name="id" value={product.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Product name"><input className="field" name="name" defaultValue={product?.name} required /></Field>
        <Field label="SKU"><input className="field" name="sku" defaultValue={product?.sku} required /></Field>
        <Field label="Barcode"><input className="field" name="barcode" defaultValue={product?.barcode ?? ""} /></Field>
        <Field label="Category">
          <select className="field" name="categoryId" defaultValue={product?.categoryId} required>
            <option value="">Select a category</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </Field>
        <Field label="Cost price"><input className="field" name="costPrice" type="number" min="0" step="0.01" defaultValue={product?.costPrice} required /></Field>
        <Field label="Selling price"><input className="field" name="sellingPrice" type="number" min="0" step="0.01" defaultValue={product?.sellingPrice} required /></Field>
        <Field label="Current stock" hint="Use Inventory for routine stock changes."><input className="field" name="stock" type="number" min="0" step="1" defaultValue={product?.stock ?? 0} required /></Field>
        <Field label="Low-stock threshold"><input className="field" name="minimumStock" type="number" min="0" step="1" defaultValue={product?.minimumStock ?? 5} required /></Field>
      </div>
      <Field label="Description"><textarea className="field min-h-20 resize-y" name="description" defaultValue={product?.description ?? ""} /></Field>
      <div className="flex flex-wrap gap-x-5 gap-y-3 text-xs font-semibold">
        <label className="flex items-center gap-2"><input type="checkbox" name="taxable" defaultChecked={product?.taxable ?? true} /> GST applicable</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Active product</label>
      </div>
      <button className="btn btn-primary"><Save size={14} /> Save product</button>
    </ActionForm>
  );
}
