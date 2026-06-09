"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Role, Resume, CompanyStatus } from "@/lib/db";

const STATUS_COLORS: Record<CompanyStatus, string> = {
  interested: "bg-blue-100 text-blue-700",
  applied: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

export default function RoleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [role, setRole] = useState<Role | null>(null);
  const [resumes, setResumes] = useState<Omit<Resume, "content">[]>([]);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    title: "",
    status: "interested" as CompanyStatus,
    jd: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  const [tailoring, setTailoring] = useState(false);
  const [tailorError, setTailorError] = useState("");

  const load = useCallback(async () => {
    const [roleRes, resumesRes] = await Promise.all([
      fetch(`/api/roles/${id}`),
      fetch(`/api/roles/${id}/resumes`),
    ]);
    if (!roleRes.ok) { router.push("/"); return; }
    const [r, resms] = await Promise.all([roleRes.json(), resumesRes.json()]);
    setRole(r);
    setForm({ title: r.title, status: r.status, jd: r.jd, notes: r.notes });
    setResumes(resms);
    setLoading(false);
  }, [id, router]);

  useEffect(() => { load(); }, [load]);

  async function saveEdit() {
    setSaving(true);
    const res = await fetch(`/api/roles/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      const updated = await res.json();
      setRole(updated);
      setEditing(false);
    }
    setSaving(false);
  }

  async function deleteRole() {
    if (!confirm("Delete this role and all its resumes?")) return;
    const companyId = role?.company_id;
    await fetch(`/api/roles/${id}`, { method: "DELETE" });
    router.push(companyId ? `/companies/${companyId}` : "/");
  }

  async function tailorResume() {
    setTailoring(true);
    setTailorError("");
    try {
      const res = await fetch(`/api/roles/${id}/tailor-resume`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setTailorError(data.error ?? "Failed to tailor resume");
      } else {
        setResumes((prev) => [data, ...prev]);
      }
    } finally {
      setTailoring(false);
    }
  }

  if (loading) return <div className="text-gray-400 text-sm">Loading…</div>;
  if (!role) return null;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Link href="/" className="text-gray-400 hover:text-gray-600 text-sm">
          ← Companies
        </Link>
        <span className="text-gray-300">/</span>
        <Link
          href={`/companies/${role.company_id}`}
          className="text-gray-500 hover:text-gray-700 text-sm"
        >
          Company
        </Link>
        <span className="text-gray-300">/</span>
        <span className="text-gray-800 font-semibold text-sm">
          {role.title || "Untitled Role"}
        </span>
        <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${STATUS_COLORS[role.status]}`}>
          {role.status}
        </span>
        <div className="ml-auto flex gap-2">
          <button onClick={() => setEditing(!editing)} className="text-sm text-indigo-600 hover:underline">
            {editing ? "Cancel" : "Edit"}
          </button>
          <button onClick={deleteRole} className="text-sm text-red-500 hover:underline">
            Delete
          </button>
        </div>
      </div>

      {/* Edit form */}
      {editing ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as CompanyStatus })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="interested">Interested</option>
                <option value="applied">Applied</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Job Description</label>
            <textarea
              value={form.jd}
              onChange={(e) => setForm({ ...form, jd: e.target.value })}
              rows={10}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          {role.notes && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Notes</p>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{role.notes}</p>
            </div>
          )}
          {role.jd ? (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Job Description</p>
              <p className="text-sm text-gray-700 whitespace-pre-wrap line-clamp-10">{role.jd}</p>
            </div>
          ) : (
            <p className="text-sm text-amber-600 bg-amber-50 rounded-lg px-4 py-3">
              No job description yet — add one to enable resume tailoring.
            </p>
          )}
        </div>
      )}

      {/* Resume tailoring */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-800">Tailored Resumes</h2>
          <button
            onClick={tailorResume}
            disabled={tailoring}
            className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {tailoring ? "Tailoring with Claude…" : "Tailor Resume"}
          </button>
        </div>

        {tailorError && (
          <p className="text-red-600 text-sm mb-3">{tailorError}</p>
        )}

        {resumes.length === 0 ? (
          <p className="text-sm text-gray-400">
            No tailored resumes yet. Click &quot;Tailor Resume&quot; to generate one using the job description above.
          </p>
        ) : (
          <div className="space-y-2">
            {resumes.map((r) => (
              <div key={r.id} className="flex items-center justify-between text-sm">
                <span className="text-gray-700 font-mono text-xs">{r.filename}</span>
                <div className="flex items-center gap-3">
                  <span className="text-gray-400 text-xs">
                    {new Date(r.created_at).toLocaleString()}
                  </span>
                  <a
                    href={`/api/resumes/${r.id}/download`}
                    className="text-indigo-600 hover:underline text-xs font-medium"
                  >
                    Download .tex
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
