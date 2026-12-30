export type UserRole = 'resident' | 'warden';
export type RoomStatus = 'Available' | 'Occupied' | 'Maintenance';
export type NoticeCategory = 'Urgent' | 'Maintenance' | 'Event' | 'General';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  roomNumber: string | null;
  createdAt: string;
}

export interface Room {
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

export interface RoomSummary {
  totalRooms: number;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  availableRooms: number;
  occupiedRooms: number;
  maintenanceRooms: number;
}

export interface Notice {
  id: string;
  title: string;
  category: NoticeCategory;
  body: string;
  authorName: string;
  authorRole: UserRole;
  pinned: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}
