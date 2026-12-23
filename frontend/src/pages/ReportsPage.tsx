import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Download } from 'lucide-react';
import { api } from '../services/api';

export function ReportsPage() {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/reports/analytics')
      .then((res) => setAnalytics(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading reports...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Workforce Reports & Exports</h1>
          <p className="text-sm text-slate-500 mt-1">
            Skill distribution, experience bands, bench duration, and Excel/CSV exports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/reports/export?type=availability&format=xlsx"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" /> Availability (XLSX)
          </a>
          <a
            href="/api/reports/export?type=allocations&format=csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" /> Allocations (CSV)
          </a>
          <a
            href="/api/reports/export?type=bench&format=xlsx"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" /> Bench (XLSX)
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Skill Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.skillDistribution || []}>
                <XAxis dataKey="technology" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="employeeCount" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Experience Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.experienceDistribution || []}>
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bench Report */}
      <div className="bg-white p-5 rounded-xl border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Current Bench Report</h2>
        {analytics?.benchReport?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b">
                  <th className="pb-2">Employee</th>
                  <th className="pb-2">Designation</th>
                  <th className="pb-2">Location</th>
                  <th className="pb-2">Available Since</th>
                  <th className="pb-2">Bench Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {analytics.benchReport.map((b: any) => (
                  <tr key={b.employeeId}>
                    <td className="py-2.5 font-medium">
                      {b.fullName} <span className="text-xs text-slate-400">({b.employeeCode})</span>
                    </td>
                    <td className="py-2.5">{b.designation}</td>
                    <td className="py-2.5">{b.location || '—'}</td>
                    <td className="py-2.5">
                      {new Date(b.availableSince).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 font-medium text-amber-700">{b.benchDays} days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500">No employees currently on bench.</p>
        )}
      </div>
    </div>
  );
}
