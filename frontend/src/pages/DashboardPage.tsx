import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { AvailabilityBadge } from '../components/StatusBadge';
import { EmployeeProfile } from '../types';

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.userType === 'ADMIN_RMG';

  const [overview, setOverview] = useState<any>(null);
  const [myProfile, setMyProfile] = useState<EmployeeProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    if (isAdmin) {
      api
        .get('/reports/overview')
        .then((res) => {
          if (active) setOverview(res.data);
        })
        .finally(() => active && setLoading(false));
    } else {
      api
        .get('/employees/me')
        .then((res) => {
          if (active) setMyProfile(res.data.employee);
        })
        .finally(() => active && setLoading(false));
    }
    return () => {
      active = false;
    };
  }, [isAdmin]);

  if (loading) {
    return <div className="text-sm text-slate-500">Loading dashboard...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome, {myProfile?.fullName || user?.email}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Maintain your skills, project experience, and latest resume for RMG visibility.
          </p>
        </div>

        {myProfile && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <div className="text-xs font-medium text-slate-500 uppercase">Current Status</div>
              <div className="mt-2">
                <AvailabilityBadge status={myProfile.availability?.status} />
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500 uppercase">Quick Actions</div>
                <p className="text-sm text-slate-600 mt-1">
                  Keep your skills and resume up to date.
                </p>
              </div>
              <Link
                to="/my-profile"
                className="mt-3 inline-flex items-center justify-center px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
              >
                Edit My Profile
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  const stats = overview?.stats || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">RMG Workforce Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Availability and project allocations at a glance. Total workforce: {stats.totalEmployees ?? 0}.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/availability"
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
          >
            Manage Availability & Allocations
          </Link>
          <Link
            to="/directory"
            className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium"
          >
            Search Directory
          </Link>
        </div>
      </div>

      {/* Availability KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          onClick={() => navigate('/directory?status=AVAILABLE')}
          className="text-left bg-emerald-50 hover:bg-emerald-100/80 transition-colors p-5 rounded-xl border border-emerald-200"
        >
          <div className="text-xs font-semibold text-emerald-700 uppercase">Available</div>
          <div className="text-3xl font-bold text-emerald-900 mt-1">{stats.available ?? 0}</div>
          <div className="text-xs text-emerald-700 mt-1">Click to view available employees</div>
        </button>

        <button
          onClick={() => navigate('/directory?status=ALLOCATED')}
          className="text-left bg-white hover:bg-slate-50 transition-colors p-5 rounded-xl border border-slate-200"
        >
          <div className="text-xs font-semibold text-slate-500 uppercase">Allocated</div>
          <div className="text-3xl font-bold text-slate-900 mt-1">{stats.allocated ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">Employees with an active project</div>
        </button>

        <button
          onClick={() => navigate('/directory?status=IN_INTERVIEW')}
          className="text-left bg-white hover:bg-slate-50 transition-colors p-5 rounded-xl border border-slate-200"
        >
          <div className="text-xs font-semibold text-slate-500 uppercase">In Interview</div>
          <div className="text-3xl font-bold text-slate-900 mt-1">{stats.inInterview ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">
            Incomplete profiles: {stats.incompleteProfiles ?? 0}
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Availability Distribution
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.statusDistribution || []}>
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-3">Upcoming Interviews</h2>
          {overview?.upcomingInterviews?.length ? (
            <div className="space-y-2.5">
              {overview.upcomingInterviews.map((intv: any) => (
                <div
                  key={intv.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {intv.employee.fullName} · {intv.clientName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {intv.projectOrOpportunity} ({intv.roundName})
                    </div>
                  </div>
                  <div className="text-xs text-slate-600">
                    {intv.interviewDate ? new Date(intv.interviewDate).toLocaleDateString() : 'TBD'}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No upcoming interviews scheduled.</p>
          )}
        </div>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Recently Updated Profiles</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {(overview?.recentlyUpdated || []).map((emp: any) => (
            <Link
              key={emp.id}
              to={`/employees/${emp.id}`}
              className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 border border-slate-100"
            >
              <div>
                <div className="text-sm font-medium text-slate-900">
                  {emp.fullName}{' '}
                  <span className="text-xs text-slate-400">({emp.employeeCode})</span>
                </div>
                <div className="text-xs text-slate-500">{emp.designation}</div>
              </div>
              <AvailabilityBadge status={emp.availability?.status} />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
