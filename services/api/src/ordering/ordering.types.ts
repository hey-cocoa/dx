export type RoomStatus = 'OPEN' | 'CLOSED' | 'PROCESSING' | 'COMPLETED';
export type OrderStatus = 'SUBMITTED' | 'CONFIRMED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';

export interface User {
  id: string;
  nickname: string;
  createdAt: string;
}

export interface MenuItem {
  id: string;
  roomId: string;
  name: string;
  description?: string;
  imageUrl?: string;
  tags: string[];
  options: string[];
  available: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoomMember {
  userId: string;
  nickname: string;
  joinedAt: string;
  isOwner: boolean;
}

export interface Room {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  inviteCode: string;
  status: RoomStatus;
  deadlineAt?: string;
  createdAt: string;
  members: Map<string, RoomMember>;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  quantity: number;
  option?: string;
  note?: string;
}

export interface Order {
  id: string;
  roomId: string;
  userId: string;
  nickname: string;
  items: OrderItem[];
  status: OrderStatus;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InviteToken {
  token: string;
  roomId: string;
  expiresAt: string;
  createdAt: string;
}
