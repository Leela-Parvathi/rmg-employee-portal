import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../services/api';
import { AvailabilityBadge } from '../components/StatusBadge';
import { EmployeeProfile } from '../types';

export function DirectoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [skills, setSkills] = useState(searchParams.get('skills') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '12');
    if (search) params.set('search', search);
    if (skills) params.set('skills', skills);
    if (status) params.set('status', status);

    setSearchParams(params, { replace: true });

    api
      .get(`/employees?${params.toString()}`)
      .then((res) => {
        if (active) {
          setEmployees(res.data.employees);
          setPagination(res.data.pagination);
        }
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [search, skills, status, page]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Employee Directory</h1>
        <p className="text-sm text-slate-500 mt-1">
          Search workforce by name, employee ID, technical skills, experience, and availability.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Name, EMP ID, role, project..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <input
          type="text"
          value={skills}
          onChange={(e) => {
            setSkills(e.target.value);
            setPage(1);
          }}
          placeholder="Skills (e.g. Python, React)"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        >
          <option value="">All Statuses</option>
          <option value="AVAILABLE">Available</option>
          <option value="ALLOCATED">Allocated</option>
          <option value="IN_INTERVIEW">In Interview</option>
        </select>
      </div>

      {/* Results */}
      {loading ? (
        <div className="text-sm text-slate-500">Searching directory...</div>
      ) : employees.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
          No employees match the current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {employees.map((emp) => {
            const empStatus = emp.availability?.status ?? 'AVAILABLE';
            const activeAlloc = emp.allocations?.[0];
            const isAllocated = empStatus === 'ALLOCATED';
            const projectLabel = isAllocated ? 'Current Project' : 'Previous Project';
            const projectName = isAllocated
              ? emp.currentProjectName || activeAlloc?.projectName || 'Not specified'
              : emp.previousProjectName || emp.projects?.[0]?.projectName || 'Not specified';
            const managerName = isAllocated
              ? emp.currentManagerName ||
                (!emp.currentProjectName && activeAlloc?.reportingManager) ||
                'Not specified'
              : emp.previousManagerName || 'Not specified';

            return (
              <Link
                key={emp.id}
                to={`/employees/${emp.id}`}
                className="bg-white p-5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{emp.fullName}</div>
                      <div className="text-xs text-slate-500">
                        {emp.employeeCode} · {emp.designation}
                      </div>
                    </div>
                    <AvailabilityBadge status={empStatus} />
                  </div>

                  <div className="mt-2.5 text-xs text-slate-600 font-medium">
                    {emp.totalExperienceYears} yrs exp
                  </div>

                  <div className="mt-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-1">
                    <div className="text-slate-700">
                      <span className="font-medium text-slate-500">{projectLabel}:</span>{' '}
                      {projectName}
                    </div>
                    <div className="text-slate-700">
                      <span className="font-medium text-slate-500">Manager:</span> {managerName}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(emp.skills.length > 6 ? emp.skills.slice(0, 5) : emp.skills).map((s) => (
                      <span
                        key={s.id}
                        className="px-2 py-0.5 rounded text-xs bg-indigo-50 text-indigo-700 font-medium"
                      >
                        {s.skillName}
                      </span>
                    ))}
                    {emp.skills.length > 6 && (
                      <span className="px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-600 font-medium">
                        +{emp.skills.length - 5} more
                      </span>
                    )}
                    {emp.skills.length === 0 && (
                      <span className="text-xs text-slate-400">No confident skills added yet</span>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="px-2.5 py-1 rounded-md bg-slate-200 text-slate-700 font-medium">
                    {emp.workCategory || 'Developer'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <div className="text-xs text-slate-500">
            Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} employees)
          </div>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
