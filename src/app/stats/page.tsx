"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

interface Stats {
  interested: number;
  applied: number;
  rejected: number;
  total: number;
}

const COLORS: Record<string, string> = {
  Interested: "#6366f1",
  Applied: "#22c55e",
  Rejected: "#ef4444",
};

const CARD_COLORS: Record<string, string> = {
  interested: "bg-indigo-50 text-indigo-700 border-indigo-100",
  applied: "bg-green-50 text-green-700 border-green-100",
  rejected: "bg-red-50 text-red-700 border-red-100",
};

export default function StatsPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then(setStats);
  }, []);

  if (!stats) return <div className="text-gray-400 text-sm">Loading…</div>;

  const chartData = [
    { name: "Interested", count: stats.interested },
    { name: "Applied", count: stats.applied },
    { name: "Rejected", count: stats.rejected },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Statistics</h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        {(["interested", "applied", "rejected"] as const).map((key) => (
          <div
            key={key}
            className={`rounded-xl border p-5 ${CARD_COLORS[key]}`}
          >
            <p className="text-3xl font-bold">{stats[key]}</p>
            <p className="text-sm mt-1 capitalize opacity-80">{key}</p>
          </div>
        ))}
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-3xl font-bold text-gray-800">{stats.total}</p>
          <p className="text-sm mt-1 text-gray-500">Total</p>
        </div>
      </div>

      {stats.total === 0 ? (
        <p className="text-gray-400 text-sm">No companies tracked yet.</p>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-700 mb-4">Applications by Status</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} barSize={48}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 13 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: "#f9fafb" }}
                contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 13 }}
              />
              <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={COLORS[entry.name]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
