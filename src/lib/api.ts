import type {
  AuthResponse,
  Notice,
  NoticeCategory,
  Room,
  RoomStatus,
  RoomSummary,
  User,
  UserRole,
} from '../types';

// Keep the Bearer token strictly in JavaScript memory (never localStorage or sessionStorage).
let activeAccessToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  activeAccessToken = token;
}

export function getAccessToken(): string | null {
  return activeAccessToken;
}

export function onUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}, authRequired = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authRequired) {
    if (!activeAccessToken) {
      throw new ApiError('Your session is not active. Please sign in.', 401);
    }
    headers.set('Authorization', `Bearer ${activeAccessToken}`);
  }

  const response = await fetch(path, {
    ...init,
    headers,
  });

  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }

  if (!response.ok) {
    if (response.status === 401 && authRequired) {
      activeAccessToken = null;
      unauthorizedHandler?.();
    }
    const message =
      typeof payload.error === 'string' ? payload.error : `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }

  return payload as unknown as T;
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const data = await apiRequest<AuthResponse>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    false
  );
  setAccessToken(data.token);
  return data;
}

export async function registerAccount(input: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  roomNumber?: string;
}): Promise<AuthResponse> {
  const data = await apiRequest<AuthResponse>(
    '/api/auth/register',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    false
  );
  setAccessToken(data.token);
  return data;
}

export async function fetchCurrentUser(): Promise<{ user: User }> {
  return apiRequest<{ user: User }>('/api/auth/me', { method: 'GET' }, true);
}

export async function logoutAccount(): Promise<void> {
  try {
    if (activeAccessToken) {
      await apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, true);
    }
  } finally {
    setAccessToken(null);
  }
}

export async function fetchRooms(filters?: {
  status?: string;
  block?: string;
}): Promise<{ rooms: Room[]; summary: RoomSummary }> {
  const params = new URLSearchParams();
  if (filters?.status && filters.status !== 'All') {
    params.set('status', filters.status);
  }
  if (filters?.block && filters.block !== 'All') {
    params.set('block', filters.block);
  }
  const qs = params.toString();
  return apiRequest<{ rooms: Room[]; summary: RoomSummary }>(
    `/api/rooms${qs ? `?${qs}` : ''}`,
    { method: 'GET' },
    true
  );
}

export async function updateRoomStatus(
  roomId: string,
  payload: { status?: RoomStatus; occupied?: number; notes?: string }
): Promise<{ room: Room; summary: RoomSummary }> {
  return apiRequest<{ room: Room; summary: RoomSummary }>(
    `/api/rooms/${encodeURIComponent(roomId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    true
  );
}

export async function reportRoomIssue(
  roomId: string,
  issue: string
): Promise<{ room: Room; summary: RoomSummary }> {
  return apiRequest<{ room: Room; summary: RoomSummary }>(
    `/api/rooms/${encodeURIComponent(roomId)}/report`,
    {
      method: 'POST',
      body: JSON.stringify({ issue }),
    },
    true
  );
}

export async function fetchNotices(category?: string): Promise<{ notices: Notice[] }> {
  const qs = category && category !== 'All' ? `?category=${encodeURIComponent(category)}` : '';
  return apiRequest<{ notices: Notice[] }>(`/api/notices${qs}`, { method: 'GET' }, true);
}

export async function createNotice(payload: {
  title: string;
  category: NoticeCategory;
  body: string;
  pinned: boolean;
}): Promise<{ notice: Notice }> {
  return apiRequest<{ notice: Notice }>(
    '/api/notices',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    true
  );
}

export async function deleteNotice(noticeId: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `/api/notices/${encodeURIComponent(noticeId)}`,
    { method: 'DELETE' },
    true
  );
}
