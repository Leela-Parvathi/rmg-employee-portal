import React, { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';

export function InterviewsPage() {
  const { user } = useAuth();
  const isAdmin = user?.userType === 'ADMIN_RMG';

  const todayStr = new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD

  const [interviews, setInterviews] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [directoryProjects, setDirectoryProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [resultManagers, setResultManagers] = useState<Record<string, string>>({});
  const [savingResultId, setSavingResultId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [employeeId, setEmployeeId] = useState('');
  const [projectOrOpportunity, setProjectOrOpportunity] = useState('');
  const [projectOpeningId, setProjectOpeningId] = useState('');
  const [interviewDate, setInterviewDate] = useState(todayStr);
  const [interviewTime, setInterviewTime] = useState('');
  const [projectRequirements, setProjectRequirements] = useState('');

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const intvRes = await api.get('/interviews');
      setInterviews(intvRes.data.interviews);
      if (isAdmin) {
        const [empRes, projRes] = await Promise.all([
          api.get('/employees?limit=100'),
          api.get('/project-directory'),
        ]);
        setEmployees(empRes.data.employees);
        setDirectoryProjects(projRes.data.projects);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, [isAdmin]);

  // Re-check the clock so interviews move to Interview Results once their time passes
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  // RMG sees upcoming interviews in the top table; past & decided interviews stay in Interview Results below
  const visibleInterviews = isAdmin
    ? interviews.filter(
        (i) =>
          i.result === 'PENDING' &&
          (!i.interviewDate || new Date(i.interviewDate).getTime() > now)
      )
    : interviews;

  const resultInterviews = isAdmin
    ? interviews
        .filter(
          (i) =>
            i.result !== 'PENDING' ||
            (i.interviewDate && new Date(i.interviewDate).getTime() <= now)
        )
        .sort((a, b) => {
          if (a.result === 'PENDING' && b.result !== 'PENDING') return -1;
          if (a.result !== 'PENDING' && b.result === 'PENDING') return 1;
          return (
            new Date(b.interviewDate || b.createdAt).getTime() -
            new Date(a.interviewDate || a.createdAt).getTime()
          );
        })
    : [];

  const handleResult = async (interview: any, result: 'SELECTED' | 'REJECTED') => {
    const label = result === 'SELECTED' ? 'Selected' : 'Rejected';
    if (
      !window.confirm(
        `Mark ${interview.employee.fullName} as ${label} for ${interview.projectOrOpportunity}? This cannot be changed later.`
      )
    ) {
      return;
    }
    setError('');
    setSavingResultId(interview.id);
    try {
      await api.put(`/interviews/${interview.id}`, {
        result,
        ...(result === 'SELECTED'
          ? { reportingManager: resultManagers[interview.id]?.trim() || null }
          : {}),
      });
      await loadData(true);
      setNow(Date.now());
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingResultId(null);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setEmployeeId('');
    setProjectOrOpportunity('');
    setProjectOpeningId('');
    setInterviewDate(todayStr);
    setInterviewTime('');
    setProjectRequirements('');
  };

  const handleStartEdit = (i: any) => {
    setEditingId(i.id);
    setEmployeeId(i.employeeId || i.employee?.id || '');
    setProjectOrOpportunity(i.projectOrOpportunity || '');
    setProjectOpeningId(i.projectOpeningId || '');
    if (i.interviewDate) {
      const d = new Date(i.interviewDate);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      setInterviewDate(`${yyyy}-${mm}-${dd}`);
      setInterviewTime(`${hh}:${min}`);
    } else {
      setInterviewDate(todayStr);
      setInterviewTime('');
    }
    setProjectRequirements(i.sharedFeedback || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const combinedIso = interviewDate
        ? new Date(`${interviewDate}T${interviewTime || '09:00'}`).toISOString()
        : null;

      if (editingId) {
        await api.put(`/interviews/${editingId}`, {
          projectOpeningId: projectOpeningId || null,
          clientName: projectOrOpportunity.trim() || 'Project',
          projectOrOpportunity: projectOrOpportunity.trim(),
          interviewDate: combinedIso,
          sharedFeedback: projectRequirements.trim() || null,
        });
      } else {
        await api.post('/interviews', {
          employeeId,
          projectOpeningId: projectOpeningId || null,
          clientName: projectOrOpportunity.trim() || 'Project',
          projectOrOpportunity: projectOrOpportunity.trim(),
          interviewDate: combinedIso,
          roundName: 'Interview',
          sharedFeedback: projectRequirements.trim() || null,
          isStatusShared: true,
        });
      }
      resetForm();
      await loadData(true);
      setNow(Date.now());
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Interview Tracking</h1>
        <p className="text-sm text-slate-500 mt-1">
          {isAdmin
            ? 'Schedule upcoming interviews. After the interview time passes, give the result in the Interview Results section below.'
            : 'View your scheduled interviews and project requirements.'}
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {isAdmin && (
        <div className="bg-white p-6 rounded-xl border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            {editingId ? 'Edit Scheduled Interview' : 'Schedule Interview'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Employee</label>
                <select
                  required
                  disabled={Boolean(editingId)}
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                >
                  <option value="">Select Employee</option>
                  {employees
                    .filter((e) => e.availability?.status !== 'ALLOCATED' || e.id === employeeId)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.fullName} ({e.employeeCode})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Project / Opportunity
                </label>
                <select
                  required
                  value={projectOpeningId || (projectOrOpportunity ? 'UNLISTED' : '')}
                  onChange={(e) => {
                    const project = directoryProjects.find((p) => p.id === e.target.value);
                    setProjectOpeningId(project?.id || '');
                    setProjectOrOpportunity(project?.projectName || '');
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="">Select Project</option>
                  {directoryProjects.map((p) => {
                    const open = p.status === 'OPEN' && p.availableSeats > 0;
                    return (
                      <option key={p.id} value={p.id} disabled={!open && p.id !== projectOpeningId}>
                        {p.projectName} ({p.roleTitle}) –{' '}
                        {open
                          ? `${p.availableSeats} ${p.availableSeats === 1 ? 'seat' : 'seats'}`
                          : 'Filled'}
                      </option>
                    );
                  })}
                  {projectOrOpportunity && !projectOpeningId && (
                    <option value="UNLISTED">{projectOrOpportunity}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Interview Date
                </label>
                <input
                  type="date"
                  required
                  min={todayStr}
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Interview Time
                </label>
                <input
                  type="time"
                  required
                  value={interviewTime}
                  onChange={(e) => setInterviewTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Project Requirements
              </label>
              <textarea
                rows={2}
                value={projectRequirements}
                onChange={(e) => setProjectRequirements(e.target.value)}
                placeholder="Key skills, experience, or deliverables expected for this project..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
              >
                {editingId ? 'Update Interview' : 'Schedule Interview'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <div className="bg-white p-5 rounded-xl border border-slate-200">
        <div className="mb-3">
          <h2 className="text-base font-semibold text-slate-900">
            {isAdmin ? 'Upcoming Interviews' : 'Your Interviews'}
          </h2>
        </div>
        {loading ? (
          <div className="py-2 text-sm text-slate-500">Loading interviews...</div>
        ) : visibleInterviews.length === 0 ? (
          <p className="py-2 text-sm text-slate-500">
            {isAdmin ? 'No upcoming interviews.' : 'No interview records found.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {isAdmin && <th className="py-3.5 px-4">Employee</th>}
                  <th className="py-3.5 px-4">Project / Opportunity</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Time</th>
                  <th className="py-3.5 px-4">Project Requirements</th>
                  {!isAdmin && <th className="py-3.5 px-4 whitespace-nowrap">Result</th>}
                  {isAdmin && <th className="py-3.5 px-4 text-right">Edit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleInterviews.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50/60 transition-colors">
                    {isAdmin && (
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{i.employee?.fullName}</div>
                        <div className="text-xs text-slate-400">{i.employee?.employeeCode}</div>
                      </td>
                    )}
                    <td className="py-4 px-4 min-w-[160px]">
                      <div className="font-medium text-slate-900">{i.projectOrOpportunity}</div>
                      {i.projectOpening?.roleTitle && (
                        <div className="text-xs text-slate-500">{i.projectOpening.roleTitle}</div>
                      )}
                    </td>
                    <td className="py-4 px-4 text-slate-600 whitespace-nowrap">
                      {i.interviewDate ? new Date(i.interviewDate).toLocaleDateString() : 'TBD'}
                    </td>
                    <td className="py-4 px-4 text-slate-600 whitespace-nowrap">
                      {i.interviewDate
                        ? new Date(i.interviewDate).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="py-4 px-4 text-xs text-slate-600 max-w-sm break-words leading-relaxed">
                      {i.sharedFeedback || '—'}
                    </td>
                    {!isAdmin && (
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${
                            i.result === 'SELECTED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : i.result === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {i.result}
                        </span>
                      </td>
                    )}
                    {isAdmin && (
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(i)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          title="Edit interview"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Interview Results (RMG only) — stays visible and read-only after a result is given */}
      {isAdmin && (
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900">Interview Results</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Interviews move here automatically after their scheduled time. Once a result is given,
              it stays visible and cannot be edited. Selected employees are automatically marked
              Allocated.
            </p>
          </div>
          {resultInterviews.length === 0 ? (
            <p className="text-sm text-slate-500">No completed interviews yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Project / Opportunity</th>
                    <th className="py-3 px-4">Interview Time</th>
                    <th className="py-3 px-4">Manager (if selected)</th>
                    <th className="py-3 px-4">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resultInterviews.map((i) => (
                    <tr key={i.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{i.employee?.fullName}</div>
                        <div className="text-xs text-slate-400">{i.employee?.employeeCode}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{i.projectOrOpportunity}</div>
                        {i.projectOpening?.roleTitle && (
                          <div className="text-xs text-slate-500">{i.projectOpening.roleTitle}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {i.interviewDate
                          ? new Date(i.interviewDate).toLocaleString([], {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        {i.result === 'PENDING' ? (
                          <input
                            type="text"
                            maxLength={120}
                            value={resultManagers[i.id] ?? i.projectOpening?.leadName ?? ''}
                            onChange={(e) =>
                              setResultManagers((prev) => ({ ...prev, [i.id]: e.target.value }))
                            }
                            placeholder="Manager Name"
                            className="w-32 px-2 py-1 text-xs border border-slate-300 rounded"
                          />
                        ) : (
                          <span className="text-sm text-slate-700">
                            {i.reportingManager || '—'}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {i.result === 'PENDING' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={savingResultId !== null}
                              onClick={() => handleResult(i, 'SELECTED')}
                              className="px-2.5 py-1 rounded-md text-xs font-medium border bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 disabled:opacity-60"
                            >
                              Selected
                            </button>
                            <button
                              type="button"
                              disabled={savingResultId !== null}
                              onClick={() => handleResult(i, 'REJECTED')}
                              className="px-2.5 py-1 rounded-md text-xs font-medium border bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 disabled:opacity-60"
                            >
                              Rejected
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${
                              i.result === 'SELECTED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {i.result === 'SELECTED' ? 'Selected' : 'Rejected'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
