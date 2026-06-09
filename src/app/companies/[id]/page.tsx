"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Company, Contact, Role, CompanyStatus } from "@/lib/db";

const STATUS_COLORS: Record<CompanyStatus, string> = {
  interested: "bg-blue-100 text-blue-700",
  applied: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [company, setCompany] = useState<Company | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const [newContact, setNewContact] = useState({ name: "", role: "", email: "" });
  const [addingContact, setAddingContact] = useState(false);

  const [addingRole, setAddingRole] = useState(false);
  const [newRole, setNewRole] = useState({
    title: "",
    status: "interested" as CompanyStatus,
    jd: "",
    notes: "",
  });
  const [savingRole, setSavingRole] = useState(false);

  const load = useCallback(async () => {
    const [compRes, contactsRes, rolesRes] = await Promise.all([
      fetch(`/api/companies/${id}`),
      fetch(`/api/companies/${id}/contacts`),
      fetch(`/api/companies/${id}/roles`),
    ]);
    if (!compRes.ok) { router.push("/"); return; }
    const [comp, conts, rls] = await Promise.all([
      compRes.json(),
      contactsRes.json(),
      rolesRes.json(),
    ]);
    setCompany(comp);
    setForm({ name: comp.name, notes: comp.notes });
    setContacts(conts);
    setRoles(rls);
    setLoading(false);
  }, [id, router]);

  useEffect(() => { load(); }, [load]);

  async function saveEdit() {
    setSaving(true);
    const res = await fetch(`/api/companies/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      const updated = await res.json();
      setCompany(updated);
      setEditing(false);
    }
    setSaving(false);
  }

  async function deleteCompany() {
    if (!confirm("Delete this company and all its roles? This cannot be undone.")) return;
    await fetch(`/api/companies/${id}`, { method: "DELETE" });
    router.push("/");
  }

  async function addContact() {
    const res = await fetch(`/api/companies/${id}/contacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newContact),
    });
    if (res.ok) {
      const contact = await res.json();
      setContacts((prev) => [...prev, contact]);
      setNewContact({ name: "", role: "", email: "" });
      setAddingContact(false);
    }
  }

  async function removeContact(contactId: number) {
    await fetch(`/api/contacts/${contactId}`, { method: "DELETE" });
    setContacts((prev) => prev.filter((c) => c.id !== contactId));
  }

  async function saveRole() {
    if (!newRole.title.trim()) return;
    setSavingRole(true);
    const res = await fetch(`/api/companies/${id}/roles`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newRole),
    });
    if (res.ok) {
      const role = await res.json();
      setRoles((prev) => [...prev, role]);
      setNewRole({ title: "", status: "interested", jd: "", notes: "" });
      setAddingRole(false);
    }
    setSavingRole(false);
  }

  async function deleteRole(roleId: number) {
    if (!confirm("Delete this role?")) return;
    await fetch(`/api/roles/${roleId}`, { method: "DELETE" });
    setRoles((prev) => prev.filter((r) => r.id !== roleId));
  }

  if (loading) return <div className="text-gray-400 text-sm">Loading…</div>;
  if (!company) return null;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Link href="/" className="text-gray-400 hover:text-gray-600 text-sm">
          ← Companies
        </Link>
        <span className="text-gray-300">/</span>
        <h1 className="text-xl font-bold">{company.name}</h1>
        <div className="ml-auto flex gap-2">
          <button onClick={() => setEditing(!editing)} className="text-sm text-indigo-600 hover:underline">
            {editing ? "Cancel" : "Edit"}
          </button>
          <button onClick={deleteCompany} className="text-sm text-red-500 hover:underline">
            Delete
          </button>
        </div>
      </div>

      {/* Company info */}
      {editing ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={3}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            onClick={saveEdit}
            disabled={saving}
            className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      ) : company.notes ? (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Notes</p>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{company.notes}</p>
        </div>
      ) : null}

      {/* Contacts */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-800">Contacts</h2>
          <button
            onClick={() => setAddingContact(!addingContact)}
            className="text-sm text-indigo-600 hover:underline"
          >
            {addingContact ? "Cancel" : "+ Add Contact"}
          </button>
        </div>

        {addingContact && (
          <div className="grid grid-cols-3 gap-2 mb-4 p-3 bg-gray-50 rounded-lg">
            <input
              type="text"
              placeholder="Name"
              value={newContact.name}
              onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
              className="border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <input
              type="text"
              placeholder="Role (e.g. Recruiter)"
              value={newContact.role}
              onChange={(e) => setNewContact({ ...newContact, role: e.target.value })}
              className="border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <div className="flex gap-1">
              <input
                type="email"
                placeholder="Email"
                value={newContact.email}
                onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                className="flex-1 border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                onClick={addContact}
                className="bg-indigo-600 text-white px-3 rounded text-sm hover:bg-indigo-700"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {contacts.length === 0 ? (
          <p className="text-sm text-gray-400">No contacts yet.</p>
        ) : (
          <div className="space-y-2">
            {contacts.map((c) => (
              <div key={c.id} className="flex items-center justify-between text-sm">
                <div>
                  <span className="font-medium text-gray-800">{c.name}</span>
                  {c.role && <span className="text-gray-400 ml-2">· {c.role}</span>}
                  {c.email && (
                    <a href={`mailto:${c.email}`} className="text-indigo-600 ml-2 hover:underline">
                      {c.email}
                    </a>
                  )}
                </div>
                <button
                  onClick={() => removeContact(c.id)}
                  className="text-gray-300 hover:text-red-400 ml-4"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Roles */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-800">Roles</h2>
          <button
            onClick={() => setAddingRole(!addingRole)}
            className="text-sm text-indigo-600 hover:underline"
          >
            {addingRole ? "Cancel" : "+ Add Role"}
          </button>
        </div>

        {addingRole && (
          <div className="border border-gray-200 rounded-lg p-4 mb-4 space-y-3 bg-gray-50">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Role Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Software Engineer"
                  value={newRole.title}
                  onChange={(e) => setNewRole({ ...newRole, title: e.target.value })}
                  className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
                <select
                  value={newRole.status}
                  onChange={(e) => setNewRole({ ...newRole, status: e.target.value as CompanyStatus })}
                  className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="interested">Interested</option>
                  <option value="applied">Applied</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Job Description</label>
              <textarea
                value={newRole.jd}
                onChange={(e) => setNewRole({ ...newRole, jd: e.target.value })}
                rows={5}
                placeholder="Paste the job description…"
                className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <button
              onClick={saveRole}
              disabled={savingRole || !newRole.title.trim()}
              className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingRole ? "Saving…" : "Save Role"}
            </button>
          </div>
        )}

        {roles.length === 0 ? (
          <p className="text-sm text-gray-400">No roles yet. Add one to start tracking applications.</p>
        ) : (
          <div className="space-y-2">
            {roles.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize shrink-0 ${STATUS_COLORS[r.status]}`}>
                    {r.status}
                  </span>
                  <span className="font-medium text-gray-800 text-sm truncate">
                    {r.title || "Untitled Role"}
                  </span>
                  {r.jd && <span className="text-xs text-gray-400 shrink-0">· has JD</span>}
                </div>
                <div className="flex items-center gap-3 shrink-0 ml-3">
                  <Link
                    href={`/roles/${r.id}`}
                    className="text-indigo-600 text-xs hover:underline font-medium"
                  >
                    Open →
                  </Link>
                  <button
                    onClick={() => deleteRole(r.id)}
                    className="text-gray-300 hover:text-red-400 text-sm"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
