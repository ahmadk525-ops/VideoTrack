import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  ClassroomRecord,
  GoogleUserProfile,
  SupervisorWorkspaceRegistration,
  UserRole,
} from '../types';
import {
  connectExistingSpreadsheet,
  fetchSessionDiscovery,
  previewSpreadsheetClassrooms,
  registerAsSupervisor,
} from '../lib/api';
import {
  getCachedAccessToken,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
} from '../lib/auth';
import { extractSpreadsheetId } from '../utils/time';
import { HeroTrainingIllustration } from './Illustrations';
import { ProposalInfographic } from './ProposalInfographic';

interface LoginGateProps {
  initialSheetFromQuery: string;
  onEnterWorkspace: (params: {
    spreadsheetId: string;
    role: UserRole;
    classroomId: string;
  }) => Promise<void>;
}

export function LoginGate({ initialSheetFromQuery, onEnterWorkspace }: LoginGateProps) {
  const [googleUser, setGoogleUser] = useState<GoogleUserProfile | null>(null);
  const [mySupervisorWorkspace, setMySupervisorWorkspace] =
    useState<SupervisorWorkspaceRegistration | null>(null);
  const [availableWorkspaces, setAvailableWorkspaces] = useState<
    Array<{
      supervisorEmail: string;
      supervisorName: string;
      spreadsheetId: string;
      spreadsheetTitle: string;
    }>
  >([]);

  const [activeSpreadsheetId, setActiveSpreadsheetId] = useState<string>(
    extractSpreadsheetId(initialSheetFromQuery) || ''
  );
  const [spreadsheetTitle, setSpreadsheetTitle] = useState<string>('');
  const [folderUrl, setFolderUrl] = useState<string>('');
  const [codeGsUrl, setCodeGsUrl] = useState<string>('');
  const [customSheetInput, setCustomSheetInput] = useState<string>('');
  const [showCustomSheetBox, setShowCustomSheetBox] = useState<boolean>(false);

  const [classrooms, setClassrooms] = useState<ClassroomRecord[]>([]);
  const [assignedClassrooms, setAssignedClassrooms] = useState<string[]>([]);
  const [isListedSupervisor, setIsListedSupervisor] = useState<boolean>(false);

  const [selectedRole, setSelectedRole] = useState<UserRole>('staff');
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>('');
  const [manualClassroomId, setManualClassroomId] = useState<string>('');

  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isRegisteringSupervisor, setIsRegisteringSupervisor] = useState(false);
  const [isLoadingSheet, setIsLoadingSheet] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [gateSuccess, setGateSuccess] = useState<string | null>(null);
  const [showInfographic, setShowInfographic] = useState(false);

  const loadSheetPreview = async (sheetId: string) => {
    const cleanId = extractSpreadsheetId(sheetId);
    if (!cleanId) return;
    setIsLoadingSheet(true);
    setGateError(null);
    try {
      const preview = await previewSpreadsheetClassrooms(cleanId);
      setActiveSpreadsheetId(preview.spreadsheetId);
      setSpreadsheetTitle(preview.spreadsheetTitle);
      setFolderUrl(preview.folderUrl || '');
      setCodeGsUrl(preview.codeGsUrl || '');
      setClassrooms(preview.classrooms);
      setAssignedClassrooms(preview.assignedClassrooms);
      setIsListedSupervisor(preview.isSupervisor);

      if (preview.isSupervisor && preview.assignedClassrooms.length === 0) {
        setSelectedRole('supervisor');
        setSelectedClassroomId(preview.classrooms[0]?.classroomId || '');
      } else if (preview.assignedClassrooms.length > 0) {
        setSelectedRole('staff');
        setSelectedClassroomId(preview.assignedClassrooms[0]);
      } else if (preview.classrooms.length > 0) {
        setSelectedClassroomId(preview.classrooms[0].classroomId);
      } else {
        setSelectedClassroomId('');
      }
    } catch (err: unknown) {
      setGateError(
        err instanceof Error ? err.message : 'Unable to preview that Google Sheet workspace.'
      );
    } finally {
      setIsLoadingSheet(false);
    }
  };

  const discoverSession = async () => {
    const discovery = await fetchSessionDiscovery();
    setGoogleUser(discovery.user);
    setMySupervisorWorkspace(discovery.mySupervisorWorkspace);
    setAvailableWorkspaces(discovery.availableWorkspaces);

    const querySheetId = extractSpreadsheetId(initialSheetFromQuery);
    const defaultSheetId =
      querySheetId ||
      discovery.mySupervisorWorkspace?.spreadsheetId ||
      discovery.availableWorkspaces[0]?.spreadsheetId ||
      '';

    if (defaultSheetId) {
      await loadSheetPreview(defaultSheetId);
    }
  };

  useEffect(() => {
    if (getCachedAccessToken()) {
      discoverSession().catch(() => {
        // Require explicit Google Sign-In
      });
    }
  }, []);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setGateError(null);
    setGateSuccess(null);
    try {
      await signInWithGoogleWorkspace(false);
      await discoverSession();
    } catch (err: unknown) {
      setGateError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRegisterAsSupervisor = async () => {
    setIsRegisteringSupervisor(true);
    setGateError(null);
    setGateSuccess(null);
    try {
      const res = await registerAsSupervisor(false);
      setMySupervisorWorkspace(res.registration);
      setFolderUrl(res.registration.folderUrl);
      setCodeGsUrl(res.registration.codeGsUrl);
      setSelectedRole('supervisor');
      setGateSuccess(
        res.alreadyExisted
          ? `Connected your existing Supervisor workspace (${res.registration.spreadsheetTitle}).`
          : `Registered as Supervisor! Automatically created your Google Drive folder, Google Sheet, and Code.gs file.`
      );
      await discoverSession();
      await loadSheetPreview(res.registration.spreadsheetId);
    } catch (err: unknown) {
      setGateError(
        err instanceof Error
          ? err.message
          : 'Could not register Supervisor workspace in Google Drive.'
      );
    } finally {
      setIsRegisteringSupervisor(false);
    }
  };

  const handleConnectCustomSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSheetInput.trim()) return;
    setIsLoadingSheet(true);
    setGateError(null);
    try {
      const connected = await connectExistingSpreadsheet(customSheetInput);
      setShowCustomSheetBox(false);
      setCustomSheetInput('');
      await loadSheetPreview(connected.spreadsheetId);
    } catch (err: unknown) {
      setGateError(
        err instanceof Error ? err.message : 'Could not connect that Google Spreadsheet.'
      );
      setIsLoadingSheet(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleWorkspace();
    setGoogleUser(null);
    setMySupervisorWorkspace(null);
    setActiveSpreadsheetId('');
    setClassrooms([]);
    setAssignedClassrooms([]);
    setGateError(null);
    setGateSuccess(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);

    if (!activeSpreadsheetId) {
      setGateError(
        'Please register as a Supervisor first or select a connected Google Sheet workspace.'
      );
      return;
    }

    const classroomToUse = (manualClassroomId.trim() || selectedClassroomId).trim();
    if (selectedRole === 'staff' && !classroomToUse) {
      setGateError('Please select or enter your assigned Classroom ID.');
      return;
    }

    setIsEntering(true);
    try {
      await onEnterWorkspace({
        spreadsheetId: activeSpreadsheetId,
        role: selectedRole,
        classroomId: classroomToUse,
      });
    } catch (err: unknown) {
      setGateError(err instanceof Error ? err.message : 'Access verification failed.');
    } finally {
      setIsEntering(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header
        className={`${showInfographic ? 'print:hidden' : ''} w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-xs`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            VIDEOTRACK
          </span>
          <div className="hidden md:flex items-center gap-6 text-sm text-slate-500">
            <span className="whitespace-nowrap shrink-0">Google Drive &amp; Sheets Sync</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap shrink-0">3x Watch Credits</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setShowInfographic(true)}
              className="text-indigo-600 font-medium hover:text-indigo-700 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Proposal Infographic
            </button>
          </div>
          {googleUser ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </header>

      <main
        className={`${showInfographic ? 'print:hidden' : ''} flex-1 flex items-center py-10 px-4 sm:px-8`}
      >
        <div className="mx-auto w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left Panel: Google Auth + Supervisor Self-Registration + Classroom Gate */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium tracking-wide text-indigo-600">
                AI Training &amp; Google Drive Classroom Tracker
              </p>
              <h1 className="mt-2.5 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-[1.15]">
                Track AI video training with verified 3x credits.
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                Register as a Supervisor to auto-create your own Google Sheet &amp;{' '}
                <span className="font-mono text-slate-800">Code.gs</span> in Google Drive, or sign
                in to your assigned Classroom ID as Staff.
              </p>

              {!googleUser ? (
                <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                  <div className="space-y-1.5">
                    <h2 className="text-base font-bold text-slate-900">
                      Sign in with your Google Account
                    </h2>
                    <p className="text-sm text-slate-600">
                      Authorizes Google Sheets &amp; Google Drive access so you can register as a
                      Supervisor or verify your assigned Classroom ID.
                    </p>
                  </div>

                  {gateError && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
                      {gateError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isSigningIn}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isSigningIn ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    <span>{isSigningIn ? 'Connecting Google Account...' : 'Sign in with Google'}</span>
                  </button>
                </div>
              ) : (
                <div className="mt-7 space-y-6">
                  {/* Verified Google Profile + Supervisor Auto-Registration */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-500">Signed in Google Account</p>
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {googleUser.name}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500">
                            ({googleUser.email})
                          </span>
                        </p>
                      </div>

                      {!mySupervisorWorkspace ? (
                        <button
                          type="button"
                          onClick={handleRegisterAsSupervisor}
                          disabled={isRegisteringSupervisor}
                          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          {isRegisteringSupervisor ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
                          )}
                          <span>
                            {isRegisteringSupervisor
                              ? 'Creating Drive & Code.gs...'
                              : 'Register as Supervisor'}
                          </span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" />
                          Supervisor Workspace Ready
                        </span>
                      )}
                    </div>

                    {!mySupervisorWorkspace && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Want to manage your own training cohorts? Click{' '}
                        <strong className="text-slate-900">Register as Supervisor</strong> to
                        automatically create a Google Sheet, Drive folder, and{' '}
                        <span className="font-mono">Code.gs</span> Apps Script in your Google Drive.
                      </p>
                    )}

                    {mySupervisorWorkspace && (
                      <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-4 text-xs">
                        <a
                          href={mySupervisorWorkspace.folderUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          <span>Drive Folder</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <a
                          href={mySupervisorWorkspace.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-emerald-700 hover:text-emerald-800"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                          <span>Google Sheet</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <a
                          href={mySupervisorWorkspace.codeGsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-900"
                        >
                          <Code2 className="h-3.5 w-3.5" />
                          <span>Code.gs in Drive</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>

                  {gateSuccess && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
                      {gateSuccess}
                    </div>
                  )}

                  {/* Workspace / Sheet Selector */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        1. Active Google Sheet Workspace
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowCustomSheetBox((prev) => !prev)}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                      >
                        {showCustomSheetBox ? 'Hide URL input' : 'Paste Sheet URL / ID'}
                      </button>
                    </div>

                    {availableWorkspaces.length > 0 && (
                      <select
                        value={activeSpreadsheetId}
                        onChange={(e) => loadSheetPreview(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                      >
                        <option value="">Select a Supervisor Workspace...</option>
                        {availableWorkspaces.map((ws) => (
                          <option key={ws.spreadsheetId} value={ws.spreadsheetId}>
                            {ws.spreadsheetTitle} ({ws.supervisorEmail})
                          </option>
                        ))}
                      </select>
                    )}

                    {showCustomSheetBox && (
                      <form onSubmit={handleConnectCustomSheet} className="flex gap-2">
                        <input
                          type="text"
                          value={customSheetInput}
                          onChange={(e) => setCustomSheetInput(e.target.value)}
                          placeholder="Paste Google Spreadsheet URL or ID..."
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-mono text-slate-900 focus:border-indigo-600 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isLoadingSheet}
                          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                        >
                          Load
                        </button>
                      </form>
                    )}

                    {activeSpreadsheetId && (
                      <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span className="font-medium text-slate-700">
                          {spreadsheetTitle || activeSpreadsheetId}
                        </span>
                        {folderUrl && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-500">Drive &amp; Code.gs Linked</span>
                          </>
                        )}
                      </p>
                    )}
                  </div>

                  {/* Role & Classroom Gate Form */}
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-2">
                        2. Choose Your Role
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRole('staff');
                            setGateError(null);
                          }}
                          className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-all cursor-pointer ${
                            selectedRole === 'staff'
                              ? 'border-indigo-600 bg-indigo-50/70 text-indigo-700 ring-1 ring-indigo-600'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Users className="h-4 w-4 shrink-0" />
                          <span className="whitespace-nowrap">User (Staff)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRole('supervisor');
                            setGateError(null);
                          }}
                          className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-all cursor-pointer ${
                            selectedRole === 'supervisor'
                              ? 'border-indigo-600 bg-indigo-50/70 text-indigo-700 ring-1 ring-indigo-600'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span className="whitespace-nowrap">Supervisor</span>
                        </button>
                      </div>

                      {selectedRole === 'supervisor' && !isListedSupervisor && activeSpreadsheetId && (
                        <p className="mt-2 text-xs text-amber-700">
                          Your email is not listed as Supervisor on the currently selected sheet.
                          Click <strong>Register as Supervisor</strong> above to create your own
                          workspace.
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="classroom-select"
                        className="block text-xs font-semibold text-slate-700 mb-2"
                      >
                        {selectedRole === 'staff'
                          ? '3. Select or Enter Assigned Classroom ID (Required)'
                          : '3. Starting Classroom (Optional if creating first classroom)'}
                      </label>

                      {classrooms.length > 0 && (
                        <select
                          id="classroom-select"
                          value={selectedClassroomId}
                          onChange={(e) => {
                            setSelectedClassroomId(e.target.value);
                            setManualClassroomId('');
                            setGateError(null);
                          }}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                        >
                          <option value="">
                            {selectedRole === 'staff'
                              ? 'Select your Classroom ID...'
                              : 'Create or switch classrooms inside'}
                          </option>
                          {classrooms.map((cls) => (
                            <option key={cls.classroomId} value={cls.classroomId}>
                              {cls.classroomId} — {cls.classroomName}
                              {assignedClassrooms.includes(cls.classroomId)
                                ? ' (Assigned to you)'
                                : ''}
                            </option>
                          ))}
                        </select>
                      )}

                      <div className={classrooms.length > 0 ? 'mt-3' : ''}>
                        <div className="relative">
                          <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            value={manualClassroomId}
                            onChange={(e) => {
                              setManualClassroomId(e.target.value);
                              setGateError(null);
                            }}
                            placeholder="Enter Classroom ID (e.g., CLS-2026-8492)"
                            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {gateError && (
                      <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
                        {gateError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isEntering || isLoadingSheet || !activeSpreadsheetId}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <span>
                        {isEntering
                          ? 'Verifying Access...'
                          : selectedRole === 'supervisor'
                          ? 'Enter Supervisor Workspace'
                          : 'Verify & Enter Classroom'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>Google Sheets + Drive + Gemini AI Notes</span>
              <button
                type="button"
                onClick={() => setShowInfographic(true)}
                className="md:hidden font-medium text-indigo-600 hover:text-indigo-700 underline underline-offset-4 cursor-pointer"
              >
                Proposal Infographic
              </button>
              <span className="hidden sm:inline">160h KPI Certification Ready</span>
            </div>
          </div>

          {/* Right Panel: Geometric Illustration & Key Mechanics */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col justify-between">
            <HeroTrainingIllustration />

            <div className="mt-6 space-y-4 border-t border-slate-100 pt-6">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-500">Credit Multiplier</span>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  3x Video Duration
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-500">Completion Threshold</span>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  90% Active Play
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-500">AI Study Notes</span>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  1x / Video / Classroom
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-500">Certification Target</span>
                <span className="font-mono text-sm font-semibold text-indigo-600 tabular-nums">
                  160h (576,000s)
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {showInfographic && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/50 backdrop-blur-xs p-4 sm:p-8 print:static print:bg-white print:p-0"
          role="dialog"
          aria-modal="true"
        >
          <ProposalInfographic onClose={() => setShowInfographic(false)} />
        </div>
      )}
    </div>
  );
}
