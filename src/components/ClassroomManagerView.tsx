import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  FolderPlus,
  ShieldPlus,
  UserPlus,
} from 'lucide-react';
import type { ClassroomRecord, MemberRecord, SupervisorRecord } from '../types';
import { addClassroomMember, addSupervisor, createClassroom } from '../lib/api';
import { buildAppsScriptCodeGs } from '../lib/appsScriptTemplate';

interface ClassroomManagerViewProps {
  spreadsheetId: string;
  spreadsheetUrl: string;
  folderUrl?: string;
  codeGsUrl?: string;
  supervisorEmail: string;
  activeClassroomId: string;
  classrooms: ClassroomRecord[];
  members: MemberRecord[];
  supervisors: SupervisorRecord[];
  onSelectClassroom: (classroomId: string) => void;
  onRefreshWorkspace: () => Promise<void>;
}

export function ClassroomManagerView({
  spreadsheetId,
  spreadsheetUrl,
  folderUrl,
  codeGsUrl,
  supervisorEmail,
  activeClassroomId,
  classrooms,
  members,
  supervisors,
  onSelectClassroom,
  onRefreshWorkspace,
}: ClassroomManagerViewProps) {
  const [classroomName, setClassroomName] = useState('');
  const [classroomNotes, setClassroomNotes] = useState('');
  const [isCreatingClassroom, setIsCreatingClassroom] = useState(false);

  const [memberClassroomId, setMemberClassroomId] = useState(
    activeClassroomId || classrooms[0]?.classroomId || ''
  );
  const [memberUsername, setMemberUsername] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [isAddingMember, setIsAddingMember] = useState(false);

  const [supEmail, setSupEmail] = useState('');
  const [supName, setSupName] = useState('');
  const [isAddingSup, setIsAddingSup] = useState(false);

  const [showScriptCode, setShowScriptCode] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const customCodeGs = buildAppsScriptCodeGs(spreadsheetId, supervisorEmail);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classroomName.trim()) return;
    setIsCreatingClassroom(true);
    setFeedback(null);
    try {
      const created = await createClassroom({
        spreadsheetId,
        classroomName: classroomName.trim(),
        notes: classroomNotes.trim(),
      });
      setClassroomName('');
      setClassroomNotes('');
      setMemberClassroomId(created.classroomId);
      onSelectClassroom(created.classroomId);
      setFeedback({
        type: 'success',
        message: `Created Classroom ${created.classroomId} ("${created.classroomName}") and queued Staff AI's example video (SNHUPIaaOk0) in Approval Queue.`,
      });
      await onRefreshWorkspace();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not create classroom.',
      });
    } finally {
      setIsCreatingClassroom(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCls = memberClassroomId || activeClassroomId || classrooms[0]?.classroomId || '';
    if (!targetCls || !memberUsername.trim() || !memberEmail.trim()) return;
    setIsAddingMember(true);
    setFeedback(null);
    try {
      const added = await addClassroomMember({
        spreadsheetId,
        classroomId: targetCls,
        username: memberUsername.trim(),
        email: memberEmail.trim(),
      });
      setMemberUsername('');
      setMemberEmail('');
      setFeedback({
        type: 'success',
        message: `Registered ${added.username} (${added.email}) into Classroom ${added.classroomId} and shared Sheet access.`,
      });
      await onRefreshWorkspace();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not register staff member.',
      });
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleAddSupervisor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supEmail.trim()) return;
    setIsAddingSup(true);
    setFeedback(null);
    try {
      const added = await addSupervisor({
        spreadsheetId,
        email: supEmail.trim(),
        name: supName.trim(),
      });
      setSupEmail('');
      setSupName('');
      setFeedback({
        type: 'success',
        message: `Added ${added.email} to _Supervisors.`,
      });
      await onRefreshWorkspace();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not add co-supervisor.',
      });
    } finally {
      setIsAddingSup(false);
    }
  };

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?sheet=${encodeURIComponent(spreadsheetId)}`
      : '';

  return (
    <div className="space-y-6">
      {/* Supervisor Google Drive, Sheet & Code.gs Summary */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
              <span>Supervisor Google Drive Workspace &amp; Code.gs</span>
            </h2>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">
              Your Google Sheet, dedicated Drive folder, and automated{' '}
              <span className="font-mono text-slate-800">Code.gs</span> Apps Script are provisioned
              in your Google Drive. Share the invite link and Classroom ID with your staff.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy(inviteUrl, 'invite')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
            >
              {copiedId === 'invite' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedId === 'invite' ? 'Copied Invite Link' : 'Copy Staff Invite Link'}</span>
            </button>

            {folderUrl && (
              <a
                href={folderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <FolderOpen className="h-3.5 w-3.5 text-indigo-600" />
                <span>Drive Folder</span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </a>
            )}

            <a
              href={spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>Open Google Sheet</span>
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>

            {codeGsUrl && (
              <a
                href={codeGsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Code2 className="h-3.5 w-3.5 text-slate-700" />
                <span>Code.gs in Drive</span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </a>
            )}

            <button
              type="button"
              onClick={() => setShowScriptCode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{showScriptCode ? 'Hide Code.gs' : 'Inspect Code.gs'}</span>
            </button>
          </div>
        </div>

        {showScriptCode && (
          <div className="rounded-xl border border-slate-200 bg-slate-950 text-slate-100 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-300">
                Pre-configured <span className="font-mono text-indigo-300">Code.gs</span> stored in
                your Google Drive for Spreadsheet ID{' '}
                <span className="font-mono text-white">{spreadsheetId}</span>.
              </p>
              <button
                type="button"
                onClick={() => handleCopy(customCodeGs, 'codegs')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                {copiedId === 'codegs' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedId === 'codegs' ? 'Copied Code.gs' : 'Copy Code.gs'}</span>
              </button>
            </div>
            <pre className="max-h-64 overflow-auto text-[11px] font-mono leading-relaxed text-slate-200">
              {customCodeGs}
            </pre>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Create Classroom Form */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5">
            <FolderPlus className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">Create New Classroom</h3>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Creating a classroom generates a unique Classroom ID and automatically adds the Staff AI
            example video (<span className="font-mono">SNHUPIaaOk0</span>) to the Approval Queue so
            you can approve it for yourself and your staff.
          </p>

          <form onSubmit={handleCreateClassroom} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Classroom Name
              </label>
              <input
                type="text"
                required
                value={classroomName}
                onChange={(e) => setClassroomName(e.target.value)}
                placeholder="e.g., Q1 Applied AI Cohort"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Supervisor Notes (Optional)
              </label>
              <input
                type="text"
                value={classroomNotes}
                onChange={(e) => setClassroomNotes(e.target.value)}
                placeholder="Department, schedule, or curriculum focus"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isCreatingClassroom}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <FolderPlus className="h-4 w-4" />
              <span>{isCreatingClassroom ? 'Generating ID...' : 'Create Classroom'}</span>
            </button>
          </form>

          <div className="border-t border-slate-100 pt-5">
            <h4 className="text-xs font-semibold text-slate-600 mb-3">
              Active Classrooms ({classrooms.length})
            </h4>
            {classrooms.length === 0 ? (
              <p className="text-sm text-slate-500">
                No classrooms created yet. Create your first classroom above to generate a unique
                Classroom ID.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {classrooms.map((cls) => {
                  const isActive = cls.classroomId === activeClassroomId;
                  const count = members.filter((m) => m.classroomId === cls.classroomId).length;
                  return (
                    <div
                      key={cls.classroomId}
                      className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                        isActive
                          ? 'border-indigo-600 bg-indigo-50/40'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-indigo-700">
                            {cls.classroomId}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-xs text-slate-500 tabular-nums">
                            {count} staff
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {cls.classroomName}
                        </p>
                        {cls.notes && (
                          <p className="text-xs text-slate-500 truncate">{cls.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopy(cls.classroomId, cls.classroomId)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          title="Copy Classroom ID"
                        >
                          {copiedId === cls.classroomId ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectClassroom(cls.classroomId)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {isActive ? 'Active' : 'Switch'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Assign Staff Members & Co-Supervisors */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2.5">
              <UserPlus className="h-5 w-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">
                Register Staff Member to Classroom
              </h3>
            </div>

            <form onSubmit={handleAddMember} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Classroom ID
                </label>
                <select
                  required
                  value={memberClassroomId || activeClassroomId || classrooms[0]?.classroomId || ''}
                  onChange={(e) => setMemberClassroomId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-indigo-600 focus:outline-none"
                >
                  {classrooms.length === 0 && <option value="">Create a classroom first</option>}
                  {classrooms.map((c) => (
                    <option key={c.classroomId} value={c.classroomId}>
                      {c.classroomId} — {c.classroomName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Staff Name / Username
                  </label>
                  <input
                    type="text"
                    required
                    value={memberUsername}
                    onChange={(e) => setMemberUsername(e.target.value)}
                    placeholder="e.g., Alex Kim"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Google Account Email
                  </label>
                  <input
                    type="email"
                    required
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="alex@gmail.com"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-indigo-600 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isAddingMember || classrooms.length === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                <span>{isAddingMember ? 'Assigning...' : 'Register Staff Member'}</span>
              </button>
            </form>

            <div className="border-t border-slate-100 pt-4">
              <h4 className="text-xs font-semibold text-slate-600 mb-2.5">
                Registered Roster ({members.length})
              </h4>
              {members.length === 0 ? (
                <p className="text-sm text-slate-500">No staff assigned yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {members.map((m, idx) => (
                    <div
                      key={`${m.classroomId}-${m.email}-${idx}`}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900">{m.username}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="font-mono text-slate-500">{m.email}</span>
                      </div>
                      <span className="font-mono text-indigo-600 shrink-0">{m.classroomId}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldPlus className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">Supervisors List</h3>
            </div>

            <form onSubmit={handleAddSupervisor} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="email"
                required
                value={supEmail}
                onChange={(e) => setSupEmail(e.target.value)}
                placeholder="Co-supervisor email"
                className="sm:col-span-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
              <input
                type="text"
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="Full name"
                className="sm:col-span-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isAddingSup}
                className="rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isAddingSup ? 'Adding...' : 'Add Supervisor'}
              </button>
            </form>

            <div className="divide-y divide-slate-100 max-h-36 overflow-y-auto">
              {supervisors.map((sup) => (
                <div
                  key={sup.email}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-slate-900">{sup.name}</span>
                  <span className="font-mono text-slate-500">{sup.email}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
