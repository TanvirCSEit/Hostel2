import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BedDouble,
  Building2,
  CheckCircle2,
  Code2,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  ApiError,
  createNotice,
  deleteNotice,
  fetchNotices,
  fetchRooms,
  logoutAccount,
  reportRoomIssue,
  updateRoomStatus,
} from '../lib/api';
import type {
  Notice,
  NoticeCategory,
  Room,
  RoomStatus,
  RoomSummary,
  User,
} from '../types';
import FlutterSdkPanel from './FlutterSdkPanel';

interface DashboardScreenProps {
  user: User;
  onSignedOut: () => void;
}

type DashboardTab = 'overview' | 'rooms' | 'notices' | 'flutter';

const ROOM_STATUS_OPTIONS: Array<'All' | RoomStatus> = [
  'All',
  'Available',
  'Occupied',
  'Maintenance',
];

const BLOCK_OPTIONS: Array<'All' | 'Block A' | 'Block B' | 'Block C'> = [
  'All',
  'Block A',
  'Block B',
  'Block C',
];

const NOTICE_CATEGORIES: Array<'All' | NoticeCategory> = [
  'All',
  'Urgent',
  'Maintenance',
  'Event',
  'General',
];

function formatShortDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function RoomStatusLabel({ status }: { status: RoomStatus }) {
  if (status === 'Available') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Available</span>
      </span>
    );
  }
  if (status === 'Maintenance') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
        <Wrench className="w-3.5 h-3.5 shrink-0" />
        <span>Maintenance</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0">
      <Users className="w-3.5 h-3.5 shrink-0" />
      <span>Occupied</span>
    </span>
  );
}

export default function DashboardScreen({ user, onSignedOut }: DashboardScreenProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [summary, setSummary] = useState<RoomSummary | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'All' | RoomStatus>('All');
  const [blockFilter, setBlockFilter] = useState<'All' | 'Block A' | 'Block B' | 'Block C'>('All');
  const [roomSearch, setRoomSearch] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<'All' | NoticeCategory>('All');

  // Room Detail / Action Modal State
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [editStatus, setEditStatus] = useState<RoomStatus>('Available');
  const [editOccupied, setEditOccupied] = useState(0);
  const [editNotes, setEditNotes] = useState('');
  const [issueText, setIssueText] = useState('');
  const [roomSaving, setRoomSaving] = useState(false);
  const [roomActionError, setRoomActionError] = useState<string | null>(null);

  // New Notice Modal State (Warden)
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCatInput, setNoticeCatInput] = useState<NoticeCategory>('General');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticePinned, setNoticePinned] = useState(false);
  const [noticeSaving, setNoticeSaving] = useState(false);
  const [noticeError, setNoticeError] = useState<string | null>(null);

  const isWarden = user.role === 'warden';

  const loadDashboardData = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const [roomsRes, noticesRes] = await Promise.all([fetchRooms(), fetchNotices()]);
      setRooms(roomsRes.rooms);
      setSummary(roomsRes.summary);
      setNotices(noticesRes.notices);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to load hostel status and notices.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboardData(false);
  }, [loadDashboardData]);

  const handleSignOut = async () => {
    await logoutAccount();
    onSignedOut();
  };

  const openRoomModal = (room: Room) => {
    setSelectedRoom(room);
    setEditStatus(room.status);
    setEditOccupied(room.occupied);
    setEditNotes(room.notes);
    setIssueText('');
    setRoomActionError(null);
  };

  const handleRoomSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedRoom) return;
    setRoomSaving(true);
    setRoomActionError(null);

    try {
      const res = isWarden
        ? await updateRoomStatus(selectedRoom.id, {
            status: editStatus,
            occupied: editOccupied,
            notes: editNotes,
          })
        : await reportRoomIssue(selectedRoom.id, issueText);

      setRooms((prev) => prev.map((r) => (r.id === res.room.id ? res.room : r)));
      setSummary(res.summary);
      setSelectedRoom(null);
    } catch (err) {
      setRoomActionError(
        err instanceof ApiError ? err.message : 'Unable to save room update.'
      );
    } finally {
      setRoomSaving(false);
    }
  };

  const handleCreateNotice = async (event: FormEvent) => {
    event.preventDefault();
    setNoticeError(null);
    setNoticeSaving(true);

    try {
      const res = await createNotice({
        title: noticeTitle,
        category: noticeCatInput,
        body: noticeBody,
        pinned: noticePinned,
      });
      setNotices((prev) => {
        const next = [res.notice, ...prev];
        return next.sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
      });
      setShowNoticeModal(false);
      setNoticeTitle('');
      setNoticeBody('');
      setNoticePinned(false);
      setNoticeCatInput('General');
    } catch (err) {
      setNoticeError(
        err instanceof ApiError ? err.message : 'Failed to publish notice.'
      );
    } finally {
      setNoticeSaving(false);
    }
  };

  const handleDeleteNotice = async (noticeId: string) => {
    try {
      await deleteNotice(noticeId);
      setNotices((prev) => prev.filter((n) => n.id !== noticeId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to remove notice.');
    }
  };

  const filteredRooms = useMemo(() => {
    const query = roomSearch.trim().toLowerCase();
    return rooms.filter((room) => {
      if (statusFilter !== 'All' && room.status !== statusFilter) return false;
      if (blockFilter !== 'All' && room.block !== blockFilter) return false;
      if (
        query &&
        !room.roomNumber.toLowerCase().includes(query) &&
        !room.notes.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [rooms, statusFilter, blockFilter, roomSearch]);

  const filteredNotices = useMemo(() => {
    return notices.filter((n) => noticeCategory === 'All' || n.category === noticeCategory);
  }, [notices, noticeCategory]);

  const headerTitle =
    activeTab === 'overview'
      ? 'Overview'
      : activeTab === 'rooms'
      ? 'Room Status'
      : activeTab === 'notices'
      ? 'Official Notices'
      : 'Flutter SDK';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Meridian Court
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors ${
              activeTab === 'overview'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span>Overview</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors ${
              activeTab === 'rooms'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <BedDouble className="w-4 h-4 shrink-0" />
            <span>Room Status</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notices')}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors ${
              activeTab === 'notices'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Megaphone className="w-4 h-4 shrink-0" />
            <span>Notices</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('flutter')}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors ${
              activeTab === 'flutter'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Code2 className="w-4 h-4 shrink-0" />
            <span>Flutter SDK</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="mb-3 px-2">
            <div className="text-sm font-semibold text-slate-900 truncate">{user.fullName}</div>
            <div className="text-xs text-slate-500 mt-0.5 truncate">
              {user.role === 'warden' ? 'Warden' : 'Resident'}
              {user.roomNumber ? ` · Room ${user.roomNumber}` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Sticky Top Bar (Desktop 64px / Mobile 52px) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-base font-bold text-slate-900 whitespace-nowrap">
              Meridian Court
            </span>
            <span className="hidden lg:inline font-display text-base font-semibold text-slate-900 truncate">
              {headerTitle}
            </span>
            <span className="hidden lg:inline text-xs text-slate-400" aria-hidden="true">
              /
            </span>
            <span className="hidden lg:inline text-xs text-slate-500 truncate">
              {user.role === 'warden' ? 'Warden Console' : 'Resident Portal'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadDashboardData(true)}
              disabled={refreshing}
              aria-label="Refresh hostel data"
              className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:px-3.5 lg:py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {isWarden ? (
              <button
                type="button"
                onClick={() => setShowNoticeModal(true)}
                className="min-h-[40px] lg:min-h-[44px] px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Post Notice</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto space-y-6">
          {/* Mobile Signed-in Context Line */}
          <div className="lg:hidden flex items-center justify-between text-xs text-slate-500">
            <span className="truncate">
              Signed in as <strong className="text-slate-800">{user.fullName}</strong>
              {user.roomNumber ? ` · Room ${user.roomNumber}` : ''}
            </span>
            <span className="shrink-0 font-medium text-slate-700">
              {user.role === 'warden' ? 'Warden' : 'Resident'}
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => loadDashboardData(true)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-red-200 hover:bg-red-100 shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {activeTab === 'flutter' ? (
            <FlutterSdkPanel />
          ) : loading ? (
            <div className="space-y-6" aria-label="Loading hostel dashboard">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse"
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
                <div className="lg:col-span-5 h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {/* 4-Column Summary Strip (shown on Overview) */}
              {activeTab === 'overview' && summary && (
                <section aria-label="Hostel summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                    <div className="text-xs font-medium text-slate-500">Total Rooms</div>
                    <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                      {summary.totalRooms}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 tabular-nums">
                      {summary.totalBeds} total beds across 3 blocks
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                    <div className="text-xs font-medium text-slate-500">Available Beds</div>
                    <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums">
                      {summary.availableBeds}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 tabular-nums">
                      {summary.availableRooms} rooms ready for intake
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                    <div className="text-xs font-medium text-slate-500">Occupied Rooms</div>
                    <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                      {summary.occupiedRooms}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 tabular-nums">
                      {summary.occupiedBeds} active resident beds
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                    <div className="text-xs font-medium text-slate-500">Maintenance</div>
                    <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-amber-700 tabular-nums">
                      {summary.maintenanceRooms}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 tabular-nums">
                      {summary.maintenanceRooms === 1 ? 'Room under service' : 'Rooms under service'}
                    </div>
                  </div>
                </section>
              )}

              {/* Main Content Split */}
              <div
                className={
                  activeTab === 'overview'
                    ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
                    : 'space-y-6'
                }
              >
                {/* Room Status Section */}
                {(activeTab === 'overview' || activeTab === 'rooms') && (
                  <section
                    aria-label="Room status monitor"
                    className={`${
                      activeTab === 'overview' ? 'lg:col-span-7' : 'w-full'
                    } bg-white border border-slate-200 rounded-xl overflow-hidden`}
                  >
                    <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h2 className="font-display text-base font-bold text-slate-900">
                            Room Status
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {isWarden
                              ? 'Select any room to update occupancy or maintenance state.'
                              : 'Select any room to inspect details or report an issue.'}
                          </p>
                        </div>

                        <div className="relative w-full sm:w-52">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            value={roomSearch}
                            onChange={(e) => setRoomSearch(e.target.value)}
                            placeholder="Search room (e.g. A-102)"
                            aria-label="Search rooms"
                            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:bg-white"
                          />
                        </div>
                      </div>

                      {/* Filter Controls */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                          {ROOM_STATUS_OPTIONS.map((status) => (
                            <button
                              key={status}
                              type="button"
                              onClick={() => setStatusFilter(status)}
                              className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                statusFilter === status
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {status}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                          {BLOCK_OPTIONS.map((block) => (
                            <button
                              key={block}
                              type="button"
                              onClick={() => setBlockFilter(block)}
                              className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                blockFilter === block
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {block}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {filteredRooms.length === 0 ? (
                      <div className="p-10 text-center">
                        <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm font-medium text-slate-700">
                          No rooms match the current filters
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter('All');
                            setBlockFilter('All');
                            setRoomSearch('');
                          }}
                          className="mt-3 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-lg"
                        >
                          Clear Filters
                        </button>
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-200">
                        {filteredRooms.map((room) => (
                          <li key={room.id}>
                            <button
                              type="button"
                              onClick={() => openRoomModal(room)}
                              className="w-full text-left px-4 sm:px-5 py-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-h-[64px]"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-3 flex-wrap">
                                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                                    {room.roomNumber}
                                  </span>
                                  <span className="text-xs text-slate-500">
                                    {room.block} · Floor {room.floor} ·{' '}
                                    <span className="font-mono tabular-nums text-slate-700">
                                      {room.occupied}/{room.capacity} Beds
                                    </span>
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 mt-1 line-clamp-1">
                                  {room.notes}
                                </p>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                                <span className="text-xs text-slate-400 font-mono tabular-nums">
                                  {room.lastInspected}
                                </span>
                                <RoomStatusLabel status={room.status} />
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}

                {/* Official Notices Section */}
                {(activeTab === 'overview' || activeTab === 'notices') && (
                  <section
                    aria-label="Official hostel notices"
                    className={`${
                      activeTab === 'overview' ? 'lg:col-span-5' : 'w-full'
                    } bg-white border border-slate-200 rounded-xl overflow-hidden`}
                  >
                    <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h2 className="font-display text-base font-bold text-slate-900">
                            Hostel Notices
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Pinned advisories and residence updates.
                          </p>
                        </div>
                        {isWarden && (
                          <button
                            type="button"
                            onClick={() => setShowNoticeModal(true)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                          >
                            Add Notice
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                        {NOTICE_CATEGORIES.map((category) => (
                          <button
                            key={category}
                            type="button"
                            onClick={() => setNoticeCategory(category)}
                            className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                              noticeCategory === category
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {category}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredNotices.length === 0 ? (
                      <div className="p-10 text-center">
                        <Megaphone className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm font-medium text-slate-700">
                          No notices in this category
                        </p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-200">
                        {filteredNotices.map((notice) => (
                          <li key={notice.id} className="p-4 sm:p-5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                                  <span
                                    className={`font-semibold ${
                                      notice.category === 'Urgent'
                                        ? 'text-red-700'
                                        : notice.category === 'Maintenance'
                                        ? 'text-amber-700'
                                        : 'text-blue-700'
                                    }`}
                                  >
                                    {notice.category}
                                  </span>
                                  {notice.pinned && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                                        <Pin className="w-3 h-3" />
                                        Pinned
                                      </span>
                                    </>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  <span>{notice.authorName}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">
                                    {formatShortDate(notice.createdAt)}
                                  </span>
                                </div>
                                <h3 className="text-sm font-semibold text-slate-900 mt-1.5">
                                  {notice.title}
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                                  {notice.body}
                                </p>
                              </div>

                              {isWarden && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNotice(notice.id)}
                                  aria-label={`Delete notice ${notice.title}`}
                                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}
              </div>
            </>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (60px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeTab === 'overview' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Overview</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('rooms')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeTab === 'rooms' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <BedDouble className="w-5 h-5" />
          <span>Rooms</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notices')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeTab === 'notices' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <Megaphone className="w-5 h-5" />
          <span>Notices</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('flutter')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeTab === 'flutter' ? 'text-blue-700' : 'text-slate-500'
          }`}
        >
          <Code2 className="w-5 h-5" />
          <span>Flutter</span>
        </button>
      </nav>

      {/* Room Inspect / Update / Report Bottom Sheet / Modal */}
      {selectedRoom && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Room ${selectedRoom.roomNumber} details`}
        >
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden">
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Room {selectedRoom.roomNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedRoom.block} · Floor {selectedRoom.floor} · Capacity{' '}
                  <span className="font-mono tabular-nums">{selectedRoom.capacity}</span> beds
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                aria-label="Close room modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRoomSave} className="p-5 space-y-4">
              <div className="text-xs text-slate-600">
                Amenities: {selectedRoom.amenities.join(' · ')}
              </div>

              {roomActionError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  {roomActionError}
                </div>
              )}

              {isWarden ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="room-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                        Room Status
                      </label>
                      <select
                        id="room-status"
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as RoomStatus)}
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
                      >
                        <option value="Available">Available</option>
                        <option value="Occupied">Occupied</option>
                        <option value="Maintenance">Maintenance</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="room-occupied" className="block text-xs font-medium text-slate-700 mb-1.5">
                        Occupied Beds (0–{selectedRoom.capacity})
                      </label>
                      <input
                        id="room-occupied"
                        type="number"
                        min={0}
                        max={selectedRoom.capacity}
                        value={editOccupied}
                        onChange={(e) => setEditOccupied(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="room-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Inspection & Allocation Notes
                    </label>
                    <textarea
                      id="room-notes"
                      rows={3}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    Current note: {selectedRoom.notes}
                  </div>
                  <div>
                    <label htmlFor="issue-text" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Report a Maintenance Issue
                    </label>
                    <textarea
                      id="issue-text"
                      rows={3}
                      required
                      value={issueText}
                      onChange={(e) => setIssueText(e.target.value)}
                      placeholder="Describe the plumbing, electrical, or fixture issue..."
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedRoom(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={roomSaving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold"
                >
                  {roomSaving
                    ? 'Saving...'
                    : isWarden
                    ? 'Save Room Status'
                    : 'Submit Maintenance Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Post Notice Modal (Warden) */}
      {showNoticeModal && isWarden && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Post hostel notice"
        >
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden">
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Publish Hostel Notice
              </h3>
              <button
                type="button"
                onClick={() => setShowNoticeModal(false)}
                aria-label="Close notice modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNotice} className="p-5 space-y-4">
              {noticeError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  {noticeError}
                </div>
              )}

              <div>
                <label htmlFor="notice-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Notice Title
                </label>
                <input
                  id="notice-title"
                  type="text"
                  required
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="e.g. Fire Drill Scheduled for Friday 9 AM"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label htmlFor="notice-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  id="notice-category"
                  value={noticeCatInput}
                  onChange={(e) => setNoticeCatInput(e.target.value as NoticeCategory)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl"
                >
                  <option value="General">General</option>
                  <option value="Urgent">Urgent</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Event">Event</option>
                </select>
              </div>

              <div>
                <label htmlFor="notice-body" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Announcement Details
                </label>
                <textarea
                  id="notice-body"
                  rows={4}
                  required
                  value={noticeBody}
                  onChange={(e) => setNoticeBody(e.target.value)}
                  placeholder="Write clear instructions, affected blocks, and times..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <label className="flex items-center gap-2.5 min-h-[44px] text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={noticePinned}
                  onChange={(e) => setNoticePinned(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
                <span>Pin this notice to the top of the board</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNoticeModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={noticeSaving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold"
                >
                  {noticeSaving ? 'Publishing...' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
