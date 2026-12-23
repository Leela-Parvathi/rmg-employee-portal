import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';

export function AdminPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [importReport, setImportReport] = useState<any>(null);
  const [error, setError] = useState('');

  // Create user form
  const [fullName, setFullName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [email, setEmail] = useState('');
  const [tier, setTier] = useState('');
  const [creating, setCreating] = useState(false);
  const [createResult, setCreateResult] = useState<any>(null);
  const [userType, setUserType] = useState<'EMPLOYEE' | 'ADMIN_RMG'>('EMPLOYEE');

  const loadData = async () => {
    const [uRes, aRes] = await Promise.all([
      api.get('/users'),
      api.get('/users/audit-logs?limit=30'),
    ]);
    setUsers(uRes.data.users);
    setAuditLogs(aRes.data.logs);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setError('');
    setCreateResult(null);
    setCreating(true);
    try {
      const res = await api.post('/users', {
        email,
        userType,
        ...(userType === 'EMPLOYEE'
          ? { fullName: fullName.trim(), employeeCode: employeeCode.trim(), tier: tier.trim() }
          : {}),
      });
      setCreateResult(res.data);
      setFullName('');
      setEmployeeCode('');
      setEmail('');
      setTier('');
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleToggleUser = async (u: any, patch: Record<string, unknown>) => {
    setError('');
    try {
      await api.put(`/users/${u.id}`, patch);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setImportReport(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('/users/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportReport(res.data);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">RMG Admin Area</h1>
        <p className="text-sm text-slate-500 mt-1">
          Bulk import employees, manage login access, and review audit activity.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Bulk Employee Import */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Bulk Employee Import (CSV / XLSX)</h2>
            <p className="text-xs text-slate-500">
              Columns: employee_code, full_name, email, designation, department, location, experience, joining_date. Imported employees do not get automatic login access.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer">
            <Upload className="w-4 h-4" />
            Upload CSV / Excel
            <input type="file" accept=".csv,.xlsx" className="hidden" onChange={handleBulkImport} />
          </label>
        </div>

        {importReport && (
          <div className="mt-3 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-sm font-medium text-slate-900">
              Import Summary: {importReport.summary.imported} imported, {importReport.summary.failed}{' '}
              failed (of {importReport.summary.totalRows} rows)
            </div>
            <div className="max-h-56 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b">
                    <th className="pb-1">Row</th>
                    <th className="pb-1">Code</th>
                    <th className="pb-1">Email</th>
                    <th className="pb-1">Outcome</th>
                    <th className="pb-1">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {importReport.results.map((r: any) => (
                    <tr key={r.rowNumber}>
                      <td className="py-1.5">{r.rowNumber}</td>
                      <td className="py-1.5">{r.employeeCode || '—'}</td>
                      <td className="py-1.5">{r.email || '—'}</td>
                      <td className="py-1.5 font-medium">{r.outcome}</td>
                      <td className="py-1.5 text-slate-600">{r.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create User Account */}
      <div className="bg-white p-5 rounded-xl border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900">Create Login Account</h2>
        <p className="text-xs text-slate-500 mt-0.5 mb-3">
          A password is generated automatically, login is enabled, and the details are emailed. Name,
          Employee ID, Email, and Tier cannot be changed by the employee.
        </p>
        <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <select
            value={userType}
            onChange={(e) => setUserType(e.target.value as 'EMPLOYEE' | 'ADMIN_RMG')}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          >
            <option value="EMPLOYEE">Employee</option>
            <option value="ADMIN_RMG">Admin / RMG</option>
          </select>

          {userType === 'EMPLOYEE' && (
            <>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                placeholder="Employee ID (e.g. EMP006)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={tier}
                onChange={(e) => setTier(e.target.value)}
                placeholder="Tier (e.g. Tier 1)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </>
          )}

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={creating}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium disabled:opacity-60"
          >
            {creating ? 'Creating...' : 'Create & Send Email'}
          </button>
        </form>
        {createResult?.emailSent && (
          <p className="mt-3 text-sm text-slate-600">
            Account created. Login details were sent to {createResult.user.email}.
          </p>
        )}
        {createResult && !createResult.emailSent && (
          <div
            role="alert"
            className="mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900"
          >
            <p>
              Account created for {createResult.user.email}, but the email was not sent.{' '}
              {createResult.emailError}
            </p>
            <p className="mt-1">
              Share this password yourself, it is shown only once:{' '}
              <code className="font-semibold select-all">{createResult.temporaryPassword}</code>
            </p>
          </div>
        )}
      </div>

      {/* Existing User Accounts */}
      <div className="bg-white p-5 rounded-xl border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-3">User Accounts</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b">
                <th className="pb-2">Name</th>
                <th className="pb-2">Employee ID</th>
                <th className="pb-2">Email</th>
                <th className="pb-2">Tier</th>
                <th className="pb-2">Role</th>
                <th className="pb-2">Account Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 font-medium">{u.employee?.fullName || '—'}</td>
                  <td className="py-2.5">{u.employee?.employeeCode || '—'}</td>
                  <td className="py-2.5">{u.email}</td>
                  <td className="py-2.5">{u.employee?.tier || '—'}</td>
                  <td className="py-2.5">
                    {u.userType === 'ADMIN_RMG' ? 'Admin / RMG' : 'Employee'}
                  </td>
                  <td className="py-2.5">
                    <button
                      onClick={() =>
                        handleToggleUser(u, {
                          accountStatus: u.accountStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                        })
                      }
                      className={`px-2.5 py-1 rounded text-xs font-medium ${
                        u.accountStatus === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {u.accountStatus}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="bg-white p-5 rounded-xl border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Recent Audit Activity</h2>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {auditLogs.map((log) => (
            <div key={log.id} className="text-xs flex items-center justify-between p-2.5 rounded bg-slate-50">
              <div>
                <span className="font-semibold text-slate-800">{log.action}</span>{' '}
                <span className="text-slate-500">
                  on {log.entityType} ({log.entityId}) by {log.actor?.email || 'system'}
                </span>
              </div>
              <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
