import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export type UserRole = 'resident' | 'warden';
export type RoomStatus = 'Available' | 'Occupied' | 'Maintenance';
export type NoticeCategory = 'Urgent' | 'Maintenance' | 'Event' | 'General';

export interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  roomNumber: string | null;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  roomNumber: string | null;
  createdAt: string;
}

export interface RoomRecord {
  id: string;
  roomNumber: string;
  block: 'Block A' | 'Block B' | 'Block C';
  floor: number;
  capacity: number;
  occupied: number;
  status: RoomStatus;
  amenities: string[];
  notes: string;
  lastInspected: string;
  updatedAt: string;
}

export interface NoticeRecord {
  id: string;
  title: string;
  category: NoticeCategory;
  body: string;
  authorName: string;
  authorRole: UserRole;
  pinned: boolean;
  createdAt: string;
}

interface HostelDatabase {
  users: StoredUser[];
  rooms: RoomRecord[];
  notices: NoticeRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'hostel-db.json');

function createSeedRooms(): RoomRecord[] {
  const now = new Date('2026-12-17T08:30:00Z').toISOString();
  return [
    {
      id: 'rm-a101',
      roomNumber: 'A-101',
      block: 'Block A',
      floor: 1,
      capacity: 2,
      occupied: 2,
      status: 'Occupied',
      amenities: ['En-suite', 'Study Desk', 'Wi-Fi 6'],
      notes: 'All electrical outlets and window latches verified.',
      lastInspected: '2026-12-15',
      updatedAt: now,
    },
    {
      id: 'rm-a102',
      roomNumber: 'A-102',
      block: 'Block A',
      floor: 1,
      capacity: 2,
      occupied: 1,
      status: 'Available',
      amenities: ['En-suite', 'Balcony', 'Wi-Fi 6'],
      notes: '1 bunk open for spring term intake.',
      lastInspected: '2026-12-16',
      updatedAt: now,
    },
    {
      id: 'rm-a204',
      roomNumber: 'A-204',
      block: 'Block A',
      floor: 2,
      capacity: 3,
      occupied: 3,
      status: 'Occupied',
      amenities: ['Shared Bath', 'AC', 'Locker'],
      notes: 'Full occupancy confirmed by floor monitor.',
      lastInspected: '2026-12-14',
      updatedAt: now,
    },
    {
      id: 'rm-a208',
      roomNumber: 'A-208',
      block: 'Block A',
      floor: 2,
      capacity: 2,
      occupied: 0,
      status: 'Maintenance',
      amenities: ['En-suite', 'AC', 'Study Desk'],
      notes: 'HVAC thermostat replacement scheduled for Dec 18.',
      lastInspected: '2026-12-17',
      updatedAt: now,
    },
    {
      id: 'rm-b103',
      roomNumber: 'B-103',
      block: 'Block B',
      floor: 1,
      capacity: 2,
      occupied: 0,
      status: 'Available',
      amenities: ['Accessible', 'En-suite', 'Wi-Fi 6'],
      notes: 'Sanitized and ready for immediate check-in.',
      lastInspected: '2026-12-16',
      updatedAt: now,
    },
    {
      id: 'rm-b201',
      roomNumber: 'B-201',
      block: 'Block B',
      floor: 2,
      capacity: 2,
      occupied: 2,
      status: 'Occupied',
      amenities: ['En-suite', 'Study Desk', 'Wi-Fi 6'],
      notes: 'Quiet wing standard twin allocation.',
      lastInspected: '2026-12-13',
      updatedAt: now,
    },
    {
      id: 'rm-b205',
      roomNumber: 'B-205',
      block: 'Block B',
      floor: 2,
      capacity: 4,
      occupied: 2,
      status: 'Available',
      amenities: ['Shared Bath', 'Locker', 'Wi-Fi 6'],
      notes: '2 beds vacant in quad suite.',
      lastInspected: '2026-12-15',
      updatedAt: now,
    },
    {
      id: 'rm-b302',
      roomNumber: 'B-302',
      block: 'Block B',
      floor: 3,
      capacity: 1,
      occupied: 1,
      status: 'Occupied',
      amenities: ['Single Studio', 'En-suite', 'AC'],
      notes: 'Postgraduate single occupancy.',
      lastInspected: '2026-12-12',
      updatedAt: now,
    },
    {
      id: 'rm-c104',
      roomNumber: 'C-104',
      block: 'Block C',
      floor: 1,
      capacity: 2,
      occupied: 1,
      status: 'Maintenance',
      amenities: ['Shared Bath', 'Study Desk', 'Wi-Fi 6'],
      notes: 'Plumbing valve inspection requested by resident.',
      lastInspected: '2026-12-17',
      updatedAt: now,
    },
    {
      id: 'rm-c202',
      roomNumber: 'C-202',
      block: 'Block C',
      floor: 2,
      capacity: 2,
      occupied: 2,
      status: 'Occupied',
      amenities: ['En-suite', 'Balcony', 'AC'],
      notes: 'Fire detector battery tested nominal.',
      lastInspected: '2026-12-14',
      updatedAt: now,
    },
    {
      id: 'rm-c301',
      roomNumber: 'C-301',
      block: 'Block C',
      floor: 3,
      capacity: 2,
      occupied: 0,
      status: 'Available',
      amenities: ['En-suite', 'Quiet Wing', 'Wi-Fi 6'],
      notes: 'Available for transfer or new intake.',
      lastInspected: '2026-12-16',
      updatedAt: now,
    },
    {
      id: 'rm-c306',
      roomNumber: 'C-306',
      block: 'Block C',
      floor: 3,
      capacity: 3,
      occupied: 3,
      status: 'Occupied',
      amenities: ['Shared Bath', 'Study Desk', 'Locker'],
      notes: 'All three beds assigned.',
      lastInspected: '2026-12-11',
      updatedAt: now,
    },
  ];
}

function createSeedNotices(): NoticeRecord[] {
  return [
    {
      id: 'nt-001',
      title: 'Scheduled Water Pressure Maintenance in Block C',
      category: 'Urgent',
      body: 'Main riser valves in Block C (Floors 1–3) will be shut off tomorrow from 10:00 AM to 12:30 PM for pressure regulator servicing. Please store drinking water beforehand.',
      authorName: 'Meridian Administration',
      authorRole: 'warden',
      pinned: true,
      createdAt: '2026-12-17T07:45:00Z',
    },
    {
      id: 'nt-002',
      title: 'Winter Break Gate & Keycard Curfew Guidelines',
      category: 'General',
      body: 'Main courtyard turnstiles remain active 24/7 via student keycard. Guests must be signed in at the front desk before 9:30 PM throughout the winter break period.',
      authorName: 'Meridian Administration',
      authorRole: 'warden',
      pinned: true,
      createdAt: '2026-12-16T14:20:00Z',
    },
    {
      id: 'nt-003',
      title: 'Block A HVAC Filter & Thermostat Inspection',
      category: 'Maintenance',
      body: 'Facilities technicians will inspect heating units on Floor 2 of Block A between 2:00 PM and 4:00 PM on Friday. Residents do not need to be present if maintenance consent is on file.',
      authorName: 'Facilities Desk',
      authorRole: 'warden',
      pinned: false,
      createdAt: '2026-12-15T11:10:00Z',
    },
    {
      id: 'nt-004',
      title: 'Courtyard Study Hall Extended Hours for Finals',
      category: 'Event',
      body: 'The ground-floor glass study lounge and quiet booths will stay open until 2:00 AM daily starting Monday, with complimentary tea service from 8:00 PM.',
      authorName: 'Resident Council',
      authorRole: 'warden',
      pinned: false,
      createdAt: '2026-12-14T16:00:00Z',
    },
  ];
}

function loadDatabase(): HostelDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    const initial: HostelDatabase = {
      users: [],
      rooms: createSeedRooms(),
      notices: createSeedNotices(),
    };
    saveDatabase(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<HostelDatabase>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      rooms: Array.isArray(parsed.rooms) && parsed.rooms.length > 0 ? parsed.rooms : createSeedRooms(),
      notices: Array.isArray(parsed.notices) ? parsed.notices : createSeedNotices(),
    };
  } catch {
    const fallback: HostelDatabase = {
      users: [],
      rooms: createSeedRooms(),
      notices: createSeedNotices(),
    };
    saveDatabase(fallback);
    return fallback;
  }
}

function saveDatabase(db: HostelDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

const dbState: HostelDatabase = loadDatabase();

export function sanitizeUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    roomNumber: user.roomNumber,
    createdAt: user.createdAt,
  };
}

export function findUserByEmail(email: string): StoredUser | undefined {
  const normalized = email.trim().toLowerCase();
  return dbState.users.find((u) => u.email.toLowerCase() === normalized);
}

export function findUserById(id: string): StoredUser | undefined {
  return dbState.users.find((u) => u.id === id);
}

export function createUser(input: {
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  roomNumber: string | null;
}): PublicUser {
  const newUser: StoredUser = {
    id: `usr-${crypto.randomUUID()}`,
    fullName: input.fullName,
    email: input.email.toLowerCase(),
    passwordHash: input.passwordHash,
    role: input.role,
    roomNumber: input.roomNumber,
    createdAt: new Date().toISOString(),
  };
  dbState.users.push(newUser);
  saveDatabase(dbState);
  return sanitizeUser(newUser);
}

export function listRooms(filters?: { status?: string; block?: string }): RoomRecord[] {
  let result = [...dbState.rooms];
  if (filters?.status && filters.status !== 'All') {
    result = result.filter((r) => r.status === filters.status);
  }
  if (filters?.block && filters.block !== 'All') {
    result = result.filter((r) => r.block === filters.block);
  }
  return result.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
}

export function getRoomSummary() {
  const totalRooms = dbState.rooms.length;
  const totalBeds = dbState.rooms.reduce((sum, r) => sum + r.capacity, 0);
  const occupiedBeds = dbState.rooms.reduce((sum, r) => sum + r.occupied, 0);
  const availableRooms = dbState.rooms.filter((r) => r.status === 'Available').length;
  const occupiedRooms = dbState.rooms.filter((r) => r.status === 'Occupied').length;
  const maintenanceRooms = dbState.rooms.filter((r) => r.status === 'Maintenance').length;

  return {
    totalRooms,
    totalBeds,
    occupiedBeds,
    availableBeds: Math.max(0, totalBeds - occupiedBeds),
    availableRooms,
    occupiedRooms,
    maintenanceRooms,
  };
}

export function findRoomById(id: string): RoomRecord | undefined {
  return dbState.rooms.find((r) => r.id === id);
}

export function updateRoom(
  id: string,
  updates: Partial<Pick<RoomRecord, 'status' | 'occupied' | 'notes' | 'lastInspected'>>
): RoomRecord | undefined {
  const room = dbState.rooms.find((r) => r.id === id);
  if (!room) {
    return undefined;
  }
  if (typeof updates.occupied === 'number') {
    room.occupied = Math.max(0, Math.min(room.capacity, updates.occupied));
  }
  if (updates.status) {
    room.status = updates.status;
  }
  if (typeof updates.notes === 'string') {
    room.notes = updates.notes;
  }
  if (typeof updates.lastInspected === 'string') {
    room.lastInspected = updates.lastInspected;
  }
  room.updatedAt = new Date().toISOString();
  saveDatabase(dbState);
  return room;
}

export function listNotices(category?: string): NoticeRecord[] {
  let result = [...dbState.notices];
  if (category && category !== 'All') {
    result = result.filter((n) => n.category === category);
  }
  return result.sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function createNotice(input: {
  title: string;
  category: NoticeCategory;
  body: string;
  authorName: string;
  authorRole: UserRole;
  pinned: boolean;
}): NoticeRecord {
  const record: NoticeRecord = {
    id: `nt-${crypto.randomUUID().slice(0, 8)}`,
    title: input.title,
    category: input.category,
    body: input.body,
    authorName: input.authorName,
    authorRole: input.authorRole,
    pinned: input.pinned,
    createdAt: new Date().toISOString(),
  };
  dbState.notices.unshift(record);
  saveDatabase(dbState);
  return record;
}

export function deleteNotice(id: string): boolean {
  const index = dbState.notices.findIndex((n) => n.id === id);
  if (index === -1) {
    return false;
  }
  dbState.notices.splice(index, 1);
  saveDatabase(dbState);
  return true;
}
