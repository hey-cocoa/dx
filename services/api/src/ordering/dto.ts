export class QuickLoginDto {
  nickname?: string;
}

export class CreateRoomDto {
  name!: string;
  description?: string;
  deadlineAt?: string;
}

export class JoinRoomDto {
  inviteCode?: string;
  nickname?: string;
}

export class CreateMenuItemDto {
  name!: string;
  description?: string;
  imageUrl?: string;
  tags?: string[];
  options?: string[];
}

export class UpdateMenuItemDto {
  name?: string;
  description?: string;
  imageUrl?: string;
  tags?: string[];
  options?: string[];
  available?: boolean;
}

export interface OrderItemDto {
  menuItemId: string;
  quantity: number;
  option?: string;
  note?: string;
}

export class CreateOrderDto {
  items!: OrderItemDto[];
}

export class UpdateOrderDto {
  items?: OrderItemDto[];
  status?: 'SUBMITTED' | 'CONFIRMED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';
}

export class UpdateRoomStatusDto {
  status!: 'PROCESSING' | 'COMPLETED';
}

export interface SelectionItemDto {
  catalogItemId: string;
  quantity: number;
  note?: string;
}

export class CreateSelectionDto {
  items!: SelectionItemDto[];
}
