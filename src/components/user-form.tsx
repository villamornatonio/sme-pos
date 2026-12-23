"use client";

import { Save } from "lucide-react";
import { saveUser } from "@/lib/actions/admin-actions";
import { ActionForm } from "@/components/ui/action-form";
import { Field } from "@/components/ui/field";

type User = { id: string; name: string; email: string; role: "ADMIN" | "CASHIER"; active: boolean };

export function UserForm({ user }: { user?: User }) {
  return (
    <ActionForm action={saveUser} className="space-y-4">
      {user && <input type="hidden" name="id" value={user.id} />}
      <Field label="Full name"><input className="field" name="name" defaultValue={user?.name} required /></Field>
      <Field label="Email address"><input className="field" name="email" type="email" defaultValue={user?.email} required /></Field>
      <Field label="Role"><select className="field" name="role" defaultValue={user?.role ?? "CASHIER"}><option value="CASHIER">Cashier</option><option value="ADMIN">Administrator</option></select></Field>
      <Field label={user ? "New password (optional)" : "Password"}><input className="field" name="password" type="password" minLength={12} required={!user} placeholder={user ? "Leave blank to keep current" : "Minimum 12 characters"} /></Field>
      <label className="flex items-center gap-2 text-xs font-semibold"><input type="hidden" name="active" value="false" /><input type="checkbox" name="active" value="true" defaultChecked={user?.active ?? true} /> Account active</label>
      <button className="btn btn-primary w-full"><Save size={14} /> Save user</button>
    </ActionForm>
  );
}
