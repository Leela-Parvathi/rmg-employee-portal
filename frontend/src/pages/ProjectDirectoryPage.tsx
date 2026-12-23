import React, { useEffect, useState } from 'react';
import { FolderKanban, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { ProjectOpening, WorkCategory } from '../types';

export function ProjectDirectoryPage() {
  const { user } = useAuth();
  const isAdmin = user?.userType === 'ADMIN_RMG';

  const [projects, setProjects] = useState<ProjectOpening[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Admin add / edit form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState('');
  const [leadName, setLeadName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [workCategory, setWorkCategory] = useState<WorkCategory>('Developer');
  const [availableSeats, setAvailableSeats] = useState('1');
  const [requiredSkillsText, setRequiredSkillsText] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'OPEN' | 'FILLED'>('OPEN');
  const [saving, setSaving] = useState(false);

  const loadProjects = async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (skillFilter.trim()) params.skill = skillFilter.trim();
      if (categoryFilter) params.workCategory = categoryFilter;
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/project-directory', { params });
      setProjects(res.data.projects);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      loadProjects(projects.length > 0);
    }, 200);
    return () => clearTimeout(t);
  }, [search, skillFilter, categoryFilter, statusFilter]);

  const resetForm = () => {
    setEditingId(null);
    setProjectName('');
    setLeadName('');
    setRoleTitle('');
    setWorkCategory('Developer');
    setAvailableSeats('1');
    setRequiredSkillsText('');
    setDescription('');
    setStatus('OPEN');
    setShowForm(false);
  };

  const handleEdit = (p: ProjectOpening) => {
    setEditingId(p.id);
    setProjectName(p.projectName);
    setLeadName(p.leadName || '');
    setRoleTitle(p.roleTitle);
    setWorkCategory(p.workCategory || 'Developer');
    setAvailableSeats(String(p.availableSeats));
    setRequiredSkillsText(p.requiredSkills.join(', '));
    setDescription(p.description || '');
    setStatus(p.status);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim() || !roleTitle.trim() || !leadName.trim() || saving) return;
    setError('');
    const requiredSkills = requiredSkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (requiredSkills.length === 0) {
      setError('Add at least one required skill.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        projectName: projectName.trim(),
        leadName: leadName.trim() || null,
        roleTitle: roleTitle.trim(),
        workCategory,
        availableSeats: Math.max(0, parseInt(availableSeats, 10) || 0),
        requiredSkills,
        description: description.trim() || null,
        status,
      };

      if (editingId) {
        // Send seats/status only if edited here, so an assignment made meanwhile isn't undone
        const original = projects.find((p) => p.id === editingId);
        const { availableSeats: seats, status: newStatus, ...details } = payload;
        await api.put(`/project-directory/${editingId}`, {
          ...details,
          ...(seats !== original?.availableSeats ? { availableSeats: seats } : {}),
          ...(newStatus !== original?.status ? { status: newStatus } : {}),
        });
      } else {
        await api.post('/project-directory', payload);
      }

      resetForm();
      await loadProjects(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await api.delete(`/project-directory/${id}`);
      if (editingId === id) resetForm();
      await loadProjects(true);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const openProjects = projects.filter((p) => p.status === 'OPEN' && p.availableSeats > 0);
  const openSeatsTotal = openProjects.reduce((sum, p) => sum + p.availableSeats, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Project Directory</h1>
          <p className="text-sm text-slate-500 mt-1">
            Explore open projects, available seats, and the skills required for each role.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-medium text-indigo-700">
            {openSeatsTotal} open {openSeatsTotal === 1 ? 'seat' : 'seats'} across{' '}
            {openProjects.length} {openProjects.length === 1 ? 'project' : 'projects'}
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                if (showForm && !editingId) {
                  resetForm();
                } else {
                  resetForm();
                  setShowForm(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Project
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Leadership / Admin Add or Edit Form */}
      {isAdmin && showForm && (
        <div className="bg-white p-6 rounded-xl border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            {editingId ? 'Edit Project Opening' : 'Add Project to Directory'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Project Name *
                </label>
                <input
                  type="text"
                  required
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Customer Analytics Platform"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Role Needed *
                </label>
                <input
                  type="text"
                  required
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="e.g. Backend Engineer, QA Automation"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Project Lead / Manager *
                </label>
                <input
                  type="text"
                  required
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="e.g. Vikram Rao"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Classification
                </label>
                <select
                  value={workCategory}
                  onChange={(e) => setWorkCategory(e.target.value as WorkCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="Developer">Developer</option>
                  <option value="Testing">Testing</option>
                  <option value="UI / UX Designer">UI / UX Designer</option>
                  <option value="DevOps">DevOps</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Available Seats *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={availableSeats}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAvailableSeats(val);
                    const seats = parseInt(val, 10);
                    if (seats === 0) setStatus('FILLED');
                    else if (seats > 0 && status === 'FILLED') setStatus('OPEN');
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select
                  value={(parseInt(availableSeats, 10) || 0) === 0 ? 'FILLED' : status}
                  onChange={(e) => setStatus(e.target.value as 'OPEN' | 'FILLED')}
                  disabled={(parseInt(availableSeats, 10) || 0) === 0}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                >
                  <option value="OPEN">Open</option>
                  <option value="FILLED">Filled</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Required Skills * (comma-separated)
              </label>
              <input
                type="text"
                required
                value={requiredSkillsText}
                onChange={(e) => setRequiredSkillsText(e.target.value)}
                placeholder="e.g. Python, FastAPI, PostgreSQL, Docker"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Role Requirements & What Employees Need to Be Good In
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the responsibilities, technical expectations, and key areas employees should prepare..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium"
              >
                {saving ? 'Saving...' : editingId ? 'Update Project' : 'Save Project'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project, role, lead..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <input
          type="text"
          value={skillFilter}
          onChange={(e) => setSkillFilter(e.target.value)}
          placeholder="Filter by skill (e.g. React, Python)"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        >
          <option value="">All Classifications</option>
          <option value="Developer">Developer</option>
          <option value="Testing">Testing</option>
          <option value="UI / UX Designer">UI / UX Designer</option>
          <option value="DevOps">DevOps</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="FILLED">Filled</option>
        </select>
      </div>

      {/* Project Cards */}
      {loading ? (
        <div className="text-sm text-slate-500">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-slate-200 text-center">
          <FolderKanban className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm text-slate-500">
            No projects listed yet.
            {isAdmin ? ' Click "Add Project" to post open roles and skill requirements.' : ''}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p) => {
            const isOpen = p.status === 'OPEN' && p.availableSeats > 0;
            return (
              <div
                key={p.id}
                className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-semibold text-slate-900">{p.projectName}</h2>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            isOpen
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {isOpen ? 'Open' : 'Filled'}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-indigo-600 mt-0.5">{p.roleTitle}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-800">
                        <Users className="w-3.5 h-3.5 text-slate-500" />
                        {p.availableSeats} {p.availableSeats === 1 ? 'seat' : 'seats'}
                      </span>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleEdit(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            title="Edit project"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete project"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                      {p.workCategory}
                    </span>
                    {p.leadName && <span>Lead: {p.leadName}</span>}
                  </div>

                  {p.requiredSkills.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1.5">
                        Skills to be good in
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {p.requiredSkills.map((s) => (
                          <span
                            key={s}
                            className="px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-medium"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {p.description && (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-sm text-slate-600 whitespace-pre-line">
                      {p.description}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
