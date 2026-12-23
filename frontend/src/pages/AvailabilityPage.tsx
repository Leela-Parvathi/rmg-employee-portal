import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api';
import { AvailabilityBadge } from '../components/StatusBadge';

export function AvailabilityPage() {
  const [allRecords, setAllRecords] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [directoryProjects, setDirectoryProjects] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Allocation form (automatic today's date, no end date)
  const [allocEmpId, setAllocEmpId] = useState('');
  const [projectOpeningId, setProjectOpeningId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [reportingManager, setReportingManager] = useState('');
  const [role, setRole] = useState('');

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [allAvailRes, filteredAvailRes, projRes] = await Promise.all([
        api.get('/availability'),
        api.get(`/availability${statusFilter ? `?status=${statusFilter}` : ''}`),
        api.get('/project-directory'),
      ]);
      setAllRecords(allAvailRes.data.availability);
      setRecords(filteredAvailRes.data.availability);
      setDirectoryProjects(projRes.data.projects);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, [statusFilter]);

  const handleCreateAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const project = directoryProjects.find((p) => p.id === projectOpeningId);
    if (!project || assigning) return;
    setError('');
    setAssigning(true);
    try {
      const today = new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
      await api.post('/allocations', {
        employeeId: allocEmpId,
        projectOpeningId: project.id,
        projectName: project.projectName,
        reportingManager: reportingManager || null,
        role,
        startDate: today,
      });
      setAllocEmpId('');
      setProjectOpeningId('');
      setReportingManager('');
      setRole('');
      await loadData(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  // Show only Available employees in the Assign dropdown
  const assignableEmployees = allRecords
    .filter((r) => r.status === 'AVAILABLE')
    .sort((a, b) => a.employee.fullName.localeCompare(b.employee.fullName));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Availability & Resource Allocation</h1>
        <p className="text-sm text-slate-500 mt-1">
          Assign employees to projects with their manager and update workforce availability.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* New Allocation Form */}
      <div className="bg-white p-5 rounded-xl border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Assign Employee to Project</h2>
        <form onSubmit={handleCreateAllocation} className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <select
            required
            value={allocEmpId}
            onChange={(e) => setAllocEmpId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          >
            <option value="">Select Employee</option>
            {assignableEmployees.map((r) => (
              <option key={r.employee.id} value={r.employee.id}>
                {r.employee.fullName} ({r.employee.employeeCode})
              </option>
            ))}
          </select>
          <select
            required
            value={projectOpeningId}
            onChange={(e) => {
              setProjectOpeningId(e.target.value);
              const match = directoryProjects.find((p) => p.id === e.target.value);
              if (match?.leadName) setReportingManager(match.leadName);
              if (match?.roleTitle) setRole(match.roleTitle);
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          >
            <option value="">Select Project</option>
            {directoryProjects
              .filter((p) => p.status === 'OPEN' && p.availableSeats > 0)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName} ({p.roleTitle}) – {p.availableSeats}{' '}
                  {p.availableSeats === 1 ? 'seat' : 'seats'}
                </option>
              ))}
          </select>
          <input
            type="text"
            required
            value={reportingManager}
            onChange={(e) => setReportingManager(e.target.value)}
            placeholder="Manager Name"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            required
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Role / Intern"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={assigning}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium"
          >
            {assigning ? 'Assigning...' : 'Assign (Today)'}
          </button>
        </form>
      </div>

      {/* Workforce Availability Table */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Workforce Availability</h2>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
          >
            <option value="">All Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="ALLOCATED">Allocated</option>
            <option value="IN_INTERVIEW">In Interview</option>
          </select>
        </div>

        {loading ? (
          <div className="text-sm text-slate-500">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b">
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Project & Manager</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {records.map((r) => {
                  const isAllocated = r.status === 'ALLOCATED';
                  const activeAlloc = r.employee.allocations?.[0];
                  const proj = isAllocated
                    ? r.employee.currentProjectName || activeAlloc?.projectName || '—'
                    : r.employee.previousProjectName || '—';
                  const mgr = isAllocated
                    ? r.employee.currentManagerName ||
                      (!r.employee.currentProjectName && activeAlloc?.reportingManager) ||
                      '—'
                    : r.employee.previousManagerName || '—';

                  return (
                    <tr key={r.id}>
                      <td className="py-3 px-3">
                        <Link
                          to={`/employees/${r.employee.id}`}
                          className="font-medium text-indigo-600 hover:underline"
                        >
                          {r.employee.fullName}
                        </Link>
                        <div className="text-xs text-slate-400">
                          {r.employee.employeeCode} · {r.employee.designation}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                          {r.employee.workCategory || 'Developer'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <AvailabilityBadge status={r.status} />
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">
                        <div>
                          <span className="font-medium">{isAllocated ? 'Current:' : 'Prev:'}</span>{' '}
                          {proj}
                        </div>
                        <div>
                          <span className="font-medium">Mgr:</span> {mgr}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
