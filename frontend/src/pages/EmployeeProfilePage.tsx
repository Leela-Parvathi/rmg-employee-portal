import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Download, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { AvailabilityBadge } from '../components/StatusBadge';
import { EmployeeProfile, WorkCategory } from '../types';

export function EmployeeProfilePage({ isSelfRoute = false }: { isSelfRoute?: boolean }) {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.userType === 'ADMIN_RMG';

  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [saveError, setSaveError] = useState('');

  // Editable profile fields
  const [designation, setDesignation] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [workCategory, setWorkCategory] = useState<WorkCategory>('Developer');
  const [totalExperienceYears, setTotalExperienceYears] = useState('0');
  const [previousProjectName, setPreviousProjectName] = useState('');
  const [previousManagerName, setPreviousManagerName] = useState('');
  const [currentProjectName, setCurrentProjectName] = useState('');
  const [currentManagerName, setCurrentManagerName] = useState('');
  const [domain, setDomain] = useState('');
  const [professionalSummary, setProfessionalSummary] = useState('');

  // New skill form
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState('PROGRAMMING_LANGUAGE');

  // New / edit project form
  const [editingProjId, setEditingProjId] = useState<string | null>(null);
  const [projName, setProjName] = useState('');
  const [projRole, setProjRole] = useState('');
  const [projStartMonth, setProjStartMonth] = useState('');
  const [projEndMonth, setProjEndMonth] = useState('');
  const [projPrimarySkills, setProjPrimarySkills] = useState('');
  const [projSecondarySkills, setProjSecondarySkills] = useState('');
  const [projDesc, setProjDesc] = useState('');

  const loadProfile = async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const endpoint = isSelfRoute ? '/employees/me' : `/employees/${id}`;
      const res = await api.get(endpoint);
      const emp: EmployeeProfile = res.data.employee;
      setProfile(emp);
      setDesignation(emp.designation || '');
      setPhoneNumber(emp.phoneNumber || '');
      setWorkCategory(
        (['Developer', 'Testing', 'UI / UX Designer', 'DevOps'].includes(emp.workCategory)
          ? emp.workCategory
          : 'Developer') as WorkCategory
      );
      setTotalExperienceYears(String(emp.totalExperienceYears ?? 0));
      setPreviousProjectName(emp.previousProjectName || '');
      setPreviousManagerName(emp.previousManagerName || '');
      setCurrentProjectName(emp.currentProjectName || '');
      setCurrentManagerName(emp.currentManagerName || '');
      setDomain(emp.domain || '');
      setProfessionalSummary(emp.professionalSummary || '');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    setSaveState('idle');
    setSaveError('');
    loadProfile(false);
  }, [id, isSelfRoute]);

  const canEdit = Boolean(
    profile && (isAdmin || (user?.employeeId && user.employeeId === profile.id))
  );

  const handleSaveBasic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || saveState === 'saving') return;
    setSaveError('');
    setSaveState('saving');
    try {
      await api.put(`/employees/${profile.id}`, {
        designation: designation.trim() || profile.designation,
        phoneNumber: phoneNumber || null,
        workCategory,
        totalExperienceYears: Number(totalExperienceYears) || 0,
        previousProjectName: previousProjectName || null,
        previousManagerName: previousManagerName || null,
        currentProjectName: currentProjectName || null,
        currentManagerName: currentManagerName || null,
        domain: domain.trim() || null,
        professionalSummary: professionalSummary || null,
      });
      await loadProfile(true);
      setSaveState('saved');
    } catch (err) {
      setSaveState('idle');
      setSaveError(getErrorMessage(err));
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !skillName.trim()) return;
    setError('');
    try {
      await api.post(`/employees/${profile.id}/skills`, {
        skillName: skillName.trim(),
        category: skillCategory,
        experienceYears: 0,
        proficiency: 'INTERMEDIATE',
        isPrimary: true,
        lastUsedYear: new Date().getFullYear(),
      });
      setSkillName('');
      loadProfile(true);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeleteSkill = async (skillId: string) => {
    if (!profile) return;
    await api.delete(`/employees/${profile.id}/skills/${skillId}`);
    loadProfile(true);
  };

  const resetProjectForm = () => {
    setEditingProjId(null);
    setProjName('');
    setProjRole('');
    setProjStartMonth('');
    setProjEndMonth('');
    setProjPrimarySkills('');
    setProjSecondarySkills('');
    setProjDesc('');
  };

  const handleEditProject = (p: EmployeeProfile['projects'][number]) => {
    setEditingProjId(p.id);
    setProjName(p.projectName);
    setProjRole(p.role);
    setProjStartMonth(p.startDate ? p.startDate.slice(0, 7) : '');
    setProjEndMonth(p.endDate ? p.endDate.slice(0, 7) : '');
    setProjPrimarySkills(
      p.technologies
        .filter((t) => !t.startsWith('secondary:'))
        .map((t) => t.replace(/^primary:/, ''))
        .join(', ')
    );
    setProjSecondarySkills(
      p.technologies
        .filter((t) => t.startsWith('secondary:'))
        .map((t) => t.replace(/^secondary:/, ''))
        .join(', ')
    );
    setProjDesc(p.description || '');
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!profile) return;
    setError('');
    try {
      await api.delete(`/employees/${profile.id}/projects/${projectId}`);
      if (editingProjId === projectId) resetProjectForm();
      loadProfile(true);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !projName.trim() || !projRole.trim() || !projStartMonth) return;
    setError('');
    try {
      const primaryList = projPrimarySkills
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => `primary:${t}`);
      const secondaryList = projSecondarySkills
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => `secondary:${t}`);

      const payload = {
        projectName: projName.trim(),
        role: projRole.trim(),
        startDate: `${projStartMonth}-01`,
        endDate: projEndMonth ? `${projEndMonth}-01` : null,
        isOngoing: false,
        technologies: [...primaryList, ...secondaryList],
        description: projDesc || null,
      };

      if (editingProjId) {
        await api.put(`/employees/${profile.id}/projects/${editingProjId}`, payload);
        setMessage('Project updated.');
      } else {
        await api.post(`/employees/${profile.id}/projects`, payload);
        setMessage('Project added.');
      }
      resetProjectForm();
      loadProfile(true);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    setError('');
    setMessage('');
    try {
      await api.delete(`/documents/${docId}`);
      setMessage('File deleted.');
      loadProfile(true);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleUploadDoc = async (
    e: React.ChangeEvent<HTMLInputElement>,
    documentType: 'RESUME' | 'CERTIFICATE'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setError('');
    setMessage('');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentType', documentType);
    try {
      await api.post(`/documents/employees/${profile.id}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMessage(`${documentType === 'RESUME' ? 'Resume' : 'Certificate'} uploaded.`);
      loadProfile(true);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <div className="text-sm text-slate-500">Loading profile...</div>;
  if (!profile) return <div className="text-sm text-rose-600">{error || 'Profile not found'}</div>;

  const fmtMonthYear = (d?: string | null) =>
    d
      ? new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      : 'Present';

  if (!isSelfRoute) {
    const resumes = profile.documents.filter((doc) => doc.documentType === 'RESUME');
    const certificates = profile.documents.filter((doc) => doc.documentType === 'CERTIFICATE');
    const isAllocated = profile.availability?.status === 'ALLOCATED';
    const activeAlloc = profile.allocations?.find((a) => a.status === 'ACTIVE');
    const currentProject = profile.currentProjectName || activeAlloc?.projectName || null;
    const currentManager =
      profile.currentManagerName ||
      (!profile.currentProjectName && activeAlloc?.reportingManager) ||
      null;

    return (
      <div className="space-y-6">
        {/* Profile Header */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold text-slate-900">{profile.fullName}</h1>
                <AvailabilityBadge status={profile.availability?.status} />
                {profile.tier && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                    {profile.tier}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-600 mt-1">
                {profile.employeeCode} · {profile.designation}
              </p>
              <p className="text-xs text-slate-500 mt-1">{profile.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
            <div className="p-3 rounded-lg bg-slate-50">
              <div className="text-xs text-slate-500">Classification</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">
                {profile.workCategory || 'Developer'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50">
              <div className="text-xs text-slate-500">Experience</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">
                {profile.totalExperienceYears ?? 0} yrs
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50">
              <div className="text-xs text-slate-500">Phone</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">
                {profile.phoneNumber || '—'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50">
              <div className="text-xs text-slate-500">Tier</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">
                {profile.tier || '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Professional Summary & Project Assignment */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Professional Summary</h2>
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {profile.professionalSummary || 'No professional summary added yet.'}
            </p>
            {profile.domain && (
              <p className="text-sm text-slate-600 pt-1">
                <span className="font-medium text-slate-900">Domain:</span> {profile.domain}
              </p>
            )}
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Project Assignment</h2>
            {isAllocated && (
              <div className="p-3.5 rounded-lg bg-indigo-50/70 border border-indigo-100 space-y-1">
                <div className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                  Current Project
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  {currentProject || 'Not specified'}
                </div>
                <div className="text-xs text-slate-600">
                  Manager: <span className="font-medium">{currentManager || 'Not specified'}</span>
                </div>
              </div>
            )}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Previous Project
              </div>
              <div className="text-sm font-semibold text-slate-900">
                {profile.previousProjectName || 'Not specified'}
              </div>
              <div className="text-xs text-slate-600">
                Manager:{' '}
                <span className="font-medium">
                  {profile.previousManagerName || 'Not specified'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Confident Technical Skills */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Confident Technical Skills</h2>
            <span className="text-xs text-slate-500">
              {profile.skills.length} {profile.skills.length === 1 ? 'skill' : 'skills'}
            </span>
          </div>
          {profile.skills.length === 0 ? (
            <p className="text-sm text-slate-500">No technical skills recorded yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {profile.skills.map((s) => (
                <div
                  key={s.id}
                  className="inline-flex items-center px-3 py-1.5 rounded-lg bg-indigo-50/70 border border-indigo-200/80 text-sm"
                >
                  <span className="font-semibold text-slate-900">{s.skillName}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Project Experience */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Project Experience</h2>
            <span className="text-xs text-slate-500">
              {profile.projects.length} {profile.projects.length === 1 ? 'project' : 'projects'}
            </span>
          </div>
          {profile.projects.length === 0 ? (
            <p className="text-sm text-slate-500">No project experience added yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {profile.projects.map((p) => {
                const primarySkills = p.technologies
                  .filter((t) => !t.startsWith('secondary:'))
                  .map((t) => t.replace(/^primary:/, ''));
                const secondarySkills = p.technologies
                  .filter((t) => t.startsWith('secondary:'))
                  .map((t) => t.replace(/^secondary:/, ''));

                return (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900">{p.projectName}</div>
                        <div className="text-xs font-medium text-indigo-600 mt-0.5">{p.role}</div>
                      </div>
                      <span className="text-xs text-slate-500 shrink-0">
                        {fmtMonthYear(p.startDate)} – {fmtMonthYear(p.endDate)}
                      </span>
                    </div>
                    {p.description && (
                      <p className="text-sm text-slate-600 leading-relaxed">{p.description}</p>
                    )}
                    {primarySkills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-xs font-medium text-slate-500">Primary:</span>
                        {primarySkills.map((t) => (
                          <span
                            key={`p-${t}`}
                            className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-xs font-medium"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    {secondarySkills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-slate-500">Secondary:</span>
                        {secondarySkills.map((t) => (
                          <span
                            key={`s-${t}`}
                            className="px-2 py-0.5 bg-white text-slate-600 border border-slate-200 rounded text-xs"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Resumes & Certificates */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Resumes</h2>
            {resumes.length === 0 ? (
              <p className="text-sm text-slate-500">No resumes uploaded yet.</p>
            ) : (
              <div className="space-y-2">
                {resumes.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-lg border border-slate-200"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {doc.fileName}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span
                          className={`px-2 py-0.5 rounded ${
                            doc.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {doc.isActive ? 'Active' : 'Previous'}
                        </span>
                        <span>{new Date(doc.uploadedAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <a
                      href={`/api/documents/${doc.id}/download`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Certificates</h2>
            {certificates.length === 0 ? (
              <p className="text-sm text-slate-500">No certificates uploaded yet.</p>
            ) : (
              <div className="space-y-2">
                {certificates.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-lg border border-slate-200"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {doc.fileName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Uploaded {new Date(doc.uploadedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <a
                      href={`/api/documents/${doc.id}/download`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900">{profile.fullName}</h1>
            <AvailabilityBadge status={profile.availability?.status} />
            {profile.tier && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                {profile.tier}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {profile.employeeCode} · {profile.designation}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {profile.email} · {profile.workCategory || 'Developer'}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Professional Summary & Education */}
      <div className="bg-white p-6 rounded-xl border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Professional Summary & Contact
        </h2>
        <form
          onSubmit={handleSaveBasic}
          onChange={() => {
            if (saveState === 'saved') setSaveState('idle');
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Role / Designation (e.g. Software Associate Engineer, Intern)
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Software Associate Engineer, Intern"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Classification
              </label>
              <select
                disabled={!canEdit}
                value={workCategory}
                onChange={(e) => setWorkCategory(e.target.value as WorkCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              >
                <option value="Developer">Developer</option>
                <option value="Testing">Testing</option>
                <option value="UI / UX Designer">UI / UX Designer</option>
                <option value="DevOps">DevOps</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Experience (Years)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                disabled={!canEdit}
                value={totalExperienceYears}
                onChange={(e) => setTotalExperienceYears(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Phone Number</label>
              <input
                type="text"
                disabled={!canEdit}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Previous Project Worked In
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={previousProjectName}
                onChange={(e) => setPreviousProjectName(e.target.value)}
                placeholder="e.g. Project Alpha"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Previous Manager Name
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={previousManagerName}
                onChange={(e) => setPreviousManagerName(e.target.value)}
                placeholder="e.g. Vikram Rao"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Current / New Project Name (if Allocated)
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={currentProjectName}
                onChange={(e) => setCurrentProjectName(e.target.value)}
                placeholder="e.g. Project Beta"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Current Manager Name
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={currentManagerName}
                onChange={(e) => setCurrentManagerName(e.target.value)}
                placeholder="e.g. Meera Iyer"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Domain</label>
            <input
              type="text"
              disabled={!canEdit}
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="e.g. Full Stack Development, AI / ML, Cloud & DevOps, Backend Systems, QA Automation"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Professional Summary
            </label>
            <textarea
              rows={3}
              disabled={!canEdit}
              value={professionalSummary}
              onChange={(e) => setProfessionalSummary(e.target.value)}
              placeholder="Summarize your technical expertise, domain experience, and key achievements..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={saveState === 'saving'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-60 disabled:cursor-wait text-white text-sm font-medium"
              >
                {saveState === 'saved' && <Check className="w-4 h-4" />}
                {saveState === 'saving'
                  ? 'Saving...'
                  : saveState === 'saved'
                    ? 'Saved'
                    : 'Save Profile Changes'}
              </button>
              {saveError && (
                <span role="alert" className="text-sm text-rose-600">
                  {saveError}
                </span>
              )}
            </div>
          )}
        </form>
      </div>

      {/* Confident Technical Skills */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Confident Technical Skills
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Add the technical skills you are fully confident working with.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {profile.skills.map((s) => (
            <div
              key={s.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-sm"
            >
              <span className="font-medium text-slate-800">{s.skillName}</span>
              {canEdit && (
                <button
                  onClick={() => handleDeleteSkill(s.id)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
          {profile.skills.length === 0 && (
            <p className="text-sm text-slate-500">No skills recorded yet.</p>
          )}
        </div>

        {canEdit && (
          <form onSubmit={handleAddSkill} className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2">
            <input
              type="text"
              required
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Skill name"
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={skillCategory}
              onChange={(e) => setSkillCategory(e.target.value)}
              className="px-2 py-1.5 text-sm border border-slate-300 rounded-lg"
            >
              <option value="PROGRAMMING_LANGUAGE">Language</option>
              <option value="FRONTEND">Frontend</option>
              <option value="BACKEND">Backend</option>
              <option value="DATABASE">Database</option>
              <option value="CLOUD">Cloud</option>
              <option value="DEVOPS_CICD">DevOps</option>
              <option value="AI_ML">AI / ML</option>
              <option value="TESTING">Testing</option>
              <option value="OTHER">Other</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" /> Add Skill
            </button>
          </form>
        )}
      </div>

      {/* Project Experience */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Project Experience</h2>
        <div className="space-y-3">
          {profile.projects.map((p) => {
            const fmtMonthYear = (d?: string | null) =>
              d
                ? new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                : 'Present';
            const primarySkills = p.technologies
              .filter((t) => !t.startsWith('secondary:'))
              .map((t) => t.replace(/^primary:/, ''));
            const secondarySkills = p.technologies
              .filter((t) => t.startsWith('secondary:'))
              .map((t) => t.replace(/^secondary:/, ''));

            return (
              <div key={p.id} className="p-4 rounded-lg border border-slate-200 bg-slate-50/50">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-slate-900">
                    {p.projectName} · <span className="text-indigo-600">{p.role}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500">
                      {fmtMonthYear(p.startDate)} – {fmtMonthYear(p.endDate)}
                    </span>
                    {canEdit && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditProject(p)}
                          className="p-1 rounded text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          title="Edit project"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(p.id)}
                          className="p-1 rounded text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {p.description && <p className="text-sm text-slate-600 mt-1.5">{p.description}</p>}
                {primarySkills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-xs font-medium text-slate-500">Primary:</span>
                    {primarySkills.map((t) => (
                      <span
                        key={`p-${t}`}
                        className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-xs font-medium"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {secondarySkills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="text-xs font-medium text-slate-500">Secondary:</span>
                    {secondarySkills.map((t) => (
                      <span
                        key={`s-${t}`}
                        className="px-2 py-0.5 bg-white text-slate-600 border border-slate-200 rounded text-xs"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {profile.projects.length === 0 && (
            <p className="text-sm text-slate-500">No project experience added yet.</p>
          )}
        </div>

        {canEdit && (
          <form onSubmit={handleAddProject} className="space-y-3 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  placeholder="Project name"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Role</label>
                <input
                  type="text"
                  required
                  value={projRole}
                  onChange={(e) => setProjRole(e.target.value)}
                  placeholder="Your role in the project"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Primary Skills Used (comma-separated)
                </label>
                <input
                  type="text"
                  value={projPrimarySkills}
                  onChange={(e) => setProjPrimarySkills(e.target.value)}
                  placeholder="e.g. Python, FastAPI, React"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Secondary Skills Used (comma-separated)
                </label>
                <input
                  type="text"
                  value={projSecondarySkills}
                  onChange={(e) => setProjSecondarySkills(e.target.value)}
                  placeholder="e.g. Docker, PostgreSQL"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Start Month & Year
                </label>
                <input
                  type="month"
                  required
                  value={projStartMonth}
                  onChange={(e) => setProjStartMonth(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  End Month & Year
                </label>
                <input
                  type="month"
                  value={projEndMonth}
                  onChange={(e) => setProjEndMonth(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Brief Work Experience Description
              </label>
              <textarea
                rows={2}
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
                placeholder="Describe your work and contributions in this project..."
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
              >
                {editingProjId ? 'Update Project' : 'Add Project'}
              </button>
              {editingProjId && (
                <button
                  type="button"
                  onClick={resetProjectForm}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Resumes & Certificates (2 separate sections) */}
      {(canEdit || isAdmin) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Resumes Section */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">Resumes</h2>
              {canEdit && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Resume (PDF/DOCX)
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                    onChange={(e) => handleUploadDoc(e, 'RESUME')}
                  />
                </label>
              )}
            </div>

            <div className="space-y-2">
              {profile.documents
                .filter((doc) => doc.documentType === 'RESUME')
                .map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-lg border border-slate-200"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {doc.fileName}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span
                          className={`px-2 py-0.5 rounded ${
                            doc.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {doc.isActive ? 'Active' : 'Previous'}
                        </span>
                        <span>{new Date(doc.uploadedAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={`/api/documents/${doc.id}/download`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Delete resume"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              {profile.documents.filter((doc) => doc.documentType === 'RESUME').length === 0 && (
                <p className="text-sm text-slate-500">No resumes uploaded yet.</p>
              )}
            </div>
          </div>

          {/* Certificates Section */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">Certificates</h2>
              {canEdit && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Certificate
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                    onChange={(e) => handleUploadDoc(e, 'CERTIFICATE')}
                  />
                </label>
              )}
            </div>

            <div className="space-y-2">
              {profile.documents
                .filter((doc) => doc.documentType === 'CERTIFICATE')
                .map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-lg border border-slate-200"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {doc.fileName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Uploaded {new Date(doc.uploadedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={`/api/documents/${doc.id}/download`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Delete certificate"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              {profile.documents.filter((doc) => doc.documentType === 'CERTIFICATE').length ===
                0 && <p className="text-sm text-slate-500">No certificates uploaded yet.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
