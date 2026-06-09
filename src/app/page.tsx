"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CompanyWithRoles, CompanyStatus, RoleSummary } from "@/lib/db";

const STATUS_TABS = [
  { label: "All", value: "all" },
  { label: "Interested", value: "interested" },
  { label: "Applied", value: "applied" },
  { label: "Rejected", value: "rejected" },
];

const STATUS_COLORS: Record<CompanyStatus, string> = {
  interested: "bg-blue-100 text-blue-700",
  applied: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

function RoleChip({ role }: { role: RoleSummary }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs border border-gray-200 rounded-full px-2.5 py-1 bg-white">
      <span className="text-gray-700 font-medium">{role.title || "Untitled Role"}</span>
      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold capitalize ${STATUS_COLORS[role.status]}`}>
        {role.status}
      </span>
    </span>
  );
}

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<CompanyWithRoles[]>([]);
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const url =
      activeTab === "all"
        ? "/api/companies"
        : `/api/companies?status=${activeTab}`;
    fetch(url)
      .then((r) => r.json())
      .then((data) => setCompanies(data))
      .finally(() => setLoading(false));
  }, [activeTab]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Companies</h1>
        <Link
          href="/companies/new"
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
        >
          + Add Company
        </Link>
      </div>

      <div className="flex gap-1 mb-6 bg-gray-100 rounded-lg p-1 w-fit">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.value
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-gray-400 text-sm">Loading…</div>
      ) : companies.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg">No companies yet.</p>
          <Link
            href="/companies/new"
            className="text-indigo-600 text-sm mt-2 inline-block hover:underline"
          >
            Add your first company →
          </Link>
        </div>
      ) : (
        <div className="grid gap-3">
          {companies.map((c) => (
            <Link
              key={c.id}
              href={`/companies/${c.id}`}
              className="bg-white rounded-xl border border-gray-200 px-5 py-4 hover:border-indigo-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900">{c.name}</p>
                  {c.notes && (
                    <p className="text-sm text-gray-500 mt-0.5 line-clamp-1">
                      {c.notes}
                    </p>
                  )}
                </div>
                <span className="text-xs text-gray-400 shrink-0">
                  {c.roles.length} {c.roles.length === 1 ? "role" : "roles"}
                </span>
              </div>
              {c.roles.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {c.roles.map((r) => (
                    <RoleChip key={r.id} role={r} />
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
