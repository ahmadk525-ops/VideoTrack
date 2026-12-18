import {
  type AICategory,
  type ClassroomRecord,
  type GoogleUserProfile,
  type MemberRecord,
  type SuggestionStatus,
  type SupervisorRecord,
  type SupervisorWorkspaceRegistration,
  type UserRole,
  type UserTrainingLogEntry,
  type VideoNoteRecord,
  type VideoSuggestion,
  type WorkspaceBootstrapData,
  type YouTubeMetadataResponse,
} from '../types';
import { ensureFreshAccessToken, getCachedAccessToken } from './auth';

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getCachedAccessToken() || (await ensureFreshAccessToken());
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let parsed: ({ error?: string } & T) | null = null;
  try {
    parsed = JSON.parse(text) as { error?: string } & T;
  } catch {
    // Non-JSON error response
  }

  if (!res.ok) {
    throw new Error(parsed?.error || `Request failed (${res.status})`);
  }
  return (parsed || {}) as T;
}

export interface SessionDiscoveryResponse {
  user: GoogleUserProfile;
  mySupervisorWorkspace: SupervisorWorkspaceRegistration | null;
  availableWorkspaces: Array<{
    supervisorEmail: string;
    supervisorName: string;
    spreadsheetId: string;
    spreadsheetTitle: string;
  }>;
}

export async function fetchSessionDiscovery(): Promise<SessionDiscoveryResponse> {
  return apiFetch<SessionDiscoveryResponse>('/api/auth/session');
}

export async function registerAsSupervisor(forceNew = false): Promise<{
  registration: SupervisorWorkspaceRegistration;
  alreadyExisted: boolean;
}> {
  return apiFetch('/api/supervisor/register', {
    method: 'POST',
    body: JSON.stringify({ forceNew }),
  });
}

export async function connectExistingSpreadsheet(spreadsheetInput: string): Promise<{
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  classrooms: ClassroomRecord[];
  supervisors: SupervisorRecord[];
}> {
  return apiFetch('/api/sheets/connect', {
    method: 'POST',
    body: JSON.stringify({ spreadsheetInput }),
  });
}

export async function previewSpreadsheetClassrooms(spreadsheetId: string): Promise<{
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  folderUrl?: string;
  codeGsUrl?: string;
  classrooms: ClassroomRecord[];
  supervisors: SupervisorRecord[];
  assignedClassrooms: string[];
  isSupervisor: boolean;
}> {
  return apiFetch(
    `/api/sheets/preview-classrooms?spreadsheetId=${encodeURIComponent(spreadsheetId)}`
  );
}

export async function verifyRoleAndClassroom(params: {
  spreadsheetId: string;
  role: UserRole;
  classroomId: string;
}): Promise<{
  verified: boolean;
  role: UserRole;
  activeClassroomId: string;
  user: GoogleUserProfile;
}> {
  return apiFetch('/api/auth/verify-role', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function fetchWorkspaceData(params: {
  spreadsheetId: string;
  role: UserRole;
  classroomId: string;
}): Promise<WorkspaceBootstrapData> {
  const qs = new URLSearchParams({
    spreadsheetId: params.spreadsheetId,
    role: params.role,
    classroomId: params.classroomId,
  });
  return apiFetch<WorkspaceBootstrapData>(`/api/workspace/data?${qs.toString()}`);
}

export async function fetchYouTubeMetadata(url: string): Promise<YouTubeMetadataResponse> {
  return apiFetch<YouTubeMetadataResponse>(
    `/api/youtube/metadata?url=${encodeURIComponent(url)}`
  );
}

export async function createClassroom(params: {
  spreadsheetId: string;
  classroomName: string;
  notes: string;
}): Promise<ClassroomRecord> {
  return apiFetch<ClassroomRecord>('/api/classrooms', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function seedExampleVideo(params: {
  spreadsheetId: string;
  classroomId: string;
}): Promise<{ suggestion: VideoSuggestion; alreadyExists: boolean }> {
  return apiFetch('/api/suggestions/seed-example', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function addClassroomMember(params: {
  spreadsheetId: string;
  classroomId: string;
  username: string;
  email: string;
}): Promise<MemberRecord> {
  return apiFetch<MemberRecord>('/api/members', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function addSupervisor(params: {
  spreadsheetId: string;
  email: string;
  name: string;
}): Promise<SupervisorRecord> {
  return apiFetch<SupervisorRecord>('/api/supervisors', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function submitVideoSuggestion(params: {
  spreadsheetId: string;
  classroomId: string;
  username: string;
  videoTitle: string;
  youtubeUrl: string;
  aiCategory: AICategory;
  durationSeconds: number;
  notes: string;
}): Promise<VideoSuggestion> {
  return apiFetch<VideoSuggestion>('/api/suggestions', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function reviewVideoSuggestion(params: {
  spreadsheetId: string;
  requestId: string;
  decision: Extract<SuggestionStatus, 'Approved' | 'Rejected'>;
}): Promise<void> {
  await apiFetch('/api/suggestions/review', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function logTrainingCompletion(params: {
  spreadsheetId: string;
  classroomId: string;
  username: string;
  requestId: string;
  activePlaySeconds: number;
  detectedDurationSeconds: number;
}): Promise<{
  alreadyCredited: boolean;
  entry: UserTrainingLogEntry;
  totalCreditSeconds: number;
  totalCreditFormatted: string;
}> {
  return apiFetch('/api/training/complete', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function resetStaffCredits(params: {
  spreadsheetId: string;
  username: string;
}): Promise<{
  reset: boolean;
  username: string;
  totalCreditSeconds: number;
  totalCreditFormatted: string;
}> {
  return apiFetch('/api/training/reset', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function generateVideoNotes(params: {
  spreadsheetId: string;
  classroomId: string;
  requestId: string;
}): Promise<{ note: VideoNoteRecord }> {
  return apiFetch('/api/notes/generate', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function downloadVideoNotes(params: {
  spreadsheetId: string;
  noteId: string;
  fallbackTitle: string;
}): Promise<void> {
  const token = getCachedAccessToken() || (await ensureFreshAccessToken());
  const qs = new URLSearchParams({
    spreadsheetId: params.spreadsheetId,
    noteId: params.noteId,
  });
  const res = await fetch(`/api/notes/download?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || 'Failed to download study notes.');
  }

  const blob = await res.blob();
  const contentDisp = res.headers.get('Content-Disposition') || '';
  const match = contentDisp.match(/filename="([^"]+)"/);
  const filename =
    match?.[1] ||
    `${params.fallbackTitle.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60)}_notes.md`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
