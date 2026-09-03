import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  CreateMenuItemDto,
  CreateOrderDto,
  CreateRoomDto,
  JoinRoomDto,
  QuickLoginDto,
  UpdateMenuItemDto,
  UpdateOrderDto,
  UpdateRoomStatusDto,
  CreateSelectionDto,
} from './dto';
import { InviteToken, MenuItem, Order, Room, RoomMember, User } from './ordering.types';
import { CatalogCategory, CatalogItem } from './catalog.types';
import { DirectSelection, SelectionItem } from './selection.types';

const now = () => new Date().toISOString();

@Injectable()
export class OrderingService {
  private readonly users = new Map<string, User>();
  private readonly rooms = new Map<string, Room>();
  private readonly menuItems = new Map<string, MenuItem>();
  private readonly orders = new Map<string, Order>();
  private readonly inviteTokens = new Map<string, InviteToken>();
  private readonly directSelections = new Map<string, DirectSelection>();

  private readonly catalogCategories: CatalogCategory[] = [
    { id: 'breakfast', name: '早餐', description: '开启元气一天', icon: 'wb_sunny', accent: '#F7C948' },
    { id: 'lunch', name: '午餐', description: '工作日能量补给', icon: 'lunch_dining', accent: '#75C267' },
    { id: 'dinner', name: '晚餐', description: '认真吃顿好饭', icon: 'dinner_dining', accent: '#F38B68' },
    { id: 'snacks', name: '小吃', description: '随时来点快乐', icon: 'tapas', accent: '#B5D95A' },
    { id: 'dessert', name: '甜点', description: '给今天加点甜', icon: 'cake', accent: '#E9A9C9' },
    { id: 'drinks', name: '饮品', description: '清爽解渴时刻', icon: 'local_cafe', accent: '#79C8D8' },
  ];

  private readonly catalogItems: CatalogItem[] = [
    { id: 'item-congee', categoryId: 'breakfast', name: '鲜虾粥', description: '鲜虾、干贝与现熬白粥', tags: ['热乎', '清淡'], featured: true },
    { id: 'item-sandwich', categoryId: 'breakfast', name: '牛油果鸡蛋吐司', description: '全麦吐司搭配水波蛋', tags: ['轻食', '低负担'], featured: true },
    { id: 'item-rice', categoryId: 'lunch', name: '照烧鸡腿饭', description: '嫩煎鸡腿、温泉蛋和时蔬', tags: ['招牌', '饱腹'], featured: true },
    { id: 'item-noodle', categoryId: 'lunch', name: '番茄牛腩面', description: '慢炖牛腩配手工面', tags: ['汤面', '暖胃'], featured: false },
    { id: 'item-hotpot', categoryId: 'dinner', name: '番茄鸳鸯锅', description: '一半浓郁番茄，一半鲜香菌汤', tags: ['聚餐', '多人'], featured: true },
    { id: 'item-bbq', categoryId: 'dinner', name: '炭烤鸡翅', description: '外焦里嫩，适合分享', tags: ['分享', '烧烤'], featured: false },
    { id: 'item-dumpling', categoryId: 'snacks', name: '鲜肉锅贴', description: '底部焦脆，肉馅鲜香', tags: ['酥脆', '经典'], featured: true },
    { id: 'item-fries', categoryId: 'snacks', name: '海盐薯条', description: '现炸薯条配海盐', tags: ['分享', '酥脆'], featured: false },
    { id: 'item-cake', categoryId: 'dessert', name: '抹茶芝士蛋糕', description: '微苦抹茶与浓郁芝士', tags: ['下午茶', '抹茶'], featured: true },
    { id: 'item-pudding', categoryId: 'dessert', name: '焦糖布丁', description: '滑嫩布丁与焦糖脆层', tags: ['丝滑', '小份'], featured: false },
    { id: 'item-coffee', categoryId: 'drinks', name: '拿铁咖啡', description: '醇厚浓缩与绵密奶泡', tags: ['咖啡', '热饮'], featured: true },
    { id: 'item-tea', categoryId: 'drinks', name: '青提茉莉茶', description: '清新茉莉茶搭配青提果香', tags: ['清爽', '果茶'], featured: false },
  ];

  getCatalogCategories() {
    return this.catalogCategories;
  }

  getCatalogItems(categoryId?: string) {
    if (categoryId && !this.catalogCategories.some((category) => category.id === categoryId)) {
      throw new NotFoundException('菜品分类不存在');
    }
    return this.catalogItems.filter((item) => !categoryId || item.categoryId === categoryId);
  }

  getFeaturedCatalogItems() {
    return this.catalogItems.filter((item) => item.featured);
  }

  createDirectSelection(userId: string, input: CreateSelectionDto) {
    const user = this.getUser(userId);
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new BadRequestException('请至少选择一道想让我做的菜');
    }
    const items: SelectionItem[] = input.items.map((selection) => {
      const catalogItem = this.catalogItems.find((item) => item.id === selection.catalogItemId);
      if (!catalogItem) throw new BadRequestException('选择中包含不存在的菜品');
      if (!Number.isInteger(selection.quantity) || selection.quantity < 1 || selection.quantity > 99) {
        throw new BadRequestException('菜品数量必须是 1 到 99 的整数');
      }
      return { catalogItemId: catalogItem.id, name: catalogItem.name, quantity: selection.quantity, note: selection.note?.trim() };
    });
    const timestamp = now();
    const existing = [...this.directSelections.values()].find(
      (selection) => selection.userId === userId && selection.status === 'SUBMITTED',
    );
    if (existing) {
      existing.items = items;
      existing.updatedAt = timestamp;
      return existing;
    }
    const selection: DirectSelection = {
      id: randomUUID(),
      userId,
      nickname: user.nickname,
      items,
      status: 'SUBMITTED',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.directSelections.set(selection.id, selection);
    return selection;
  }

  getMyDirectSelection(userId: string) {
    this.getUser(userId);
    return [...this.directSelections.values()].find(
      (selection) => selection.userId === userId && selection.status === 'SUBMITTED',
    ) ?? null;
  }

  quickLogin(input: QuickLoginDto): User {
    const nickname = input.nickname?.trim() || `用户${randomBytes(2).toString('hex')}`;
    if (nickname.length > 30) {
      throw new BadRequestException('昵称不能超过 30 个字符');
    }
    const user: User = { id: randomUUID(), nickname, createdAt: now() };
    this.users.set(user.id, user);
    return user;
  }

  getUser(userId: string): User {
    const user = this.users.get(userId);
    if (!user) throw new NotFoundException('用户不存在或会话已失效');
    return user;
  }

  createRoom(userId: string, input: CreateRoomDto) {
    this.getUser(userId);
    const name = input.name?.trim();
    if (!name) throw new BadRequestException('房间名称不能为空');
    const deadlineAt = this.parseDeadline(input.deadlineAt);
    const owner = this.getUser(userId);
    const member: RoomMember = { userId, nickname: owner.nickname, joinedAt: now(), isOwner: true };
    const room: Room = {
      id: randomUUID(),
      name,
      description: input.description?.trim(),
      ownerId: userId,
      inviteCode: this.generateInviteCode(),
      status: 'OPEN',
      deadlineAt,
      createdAt: now(),
      members: new Map([[userId, member]]),
    };
    this.rooms.set(room.id, room);
    this.seedRoomMenu(room.id);
    return this.serializeRoom(room);
  }

  getRoom(userId: string, roomId: string) {
    const room = this.requireMember(roomId, userId);
    return this.serializeRoom(room);
  }

  joinRoom(userId: string, roomId: string, input: JoinRoomDto) {
    const user = this.getUser(userId);
    const room = this.getRoomEntity(roomId);
    if (input.inviteCode && input.inviteCode.toUpperCase() !== room.inviteCode) {
      throw new ForbiddenException('邀请码无效');
    }
    if (room.status !== 'OPEN') throw new ConflictException('房间已关闭');
    if (room.deadlineAt && new Date(room.deadlineAt).getTime() <= Date.now()) {
      room.status = 'CLOSED';
      throw new ConflictException('房间已超过点单截止时间');
    }
    const nickname = input.nickname?.trim() || user.nickname;
    room.members.set(userId, { userId, nickname, joinedAt: now(), isOwner: room.ownerId === userId });
    user.nickname = nickname;
    return this.serializeRoom(room);
  }

  createInvite(userId: string, roomId: string) {
    const room = this.requireOwner(roomId, userId);
    const token = randomBytes(12).toString('base64url');
    const invite: InviteToken = {
      token,
      roomId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: now(),
    };
    this.inviteTokens.set(token, invite);
    return {
      roomId: room.id,
      inviteCode: room.inviteCode,
      token,
      deepLink: `kitchen://invite/${token}`,
      webLink: `https://kitchen.example.com/invite/${token}`,
      expiresAt: invite.expiresAt,
    };
  }

  getMenu(userId: string, roomId: string) {
    this.requireMember(roomId, userId);
    return [...this.menuItems.values()].filter((item) => item.roomId === roomId);
  }

  createMenuItem(userId: string, roomId: string, input: CreateMenuItemDto) {
    this.requireOwner(roomId, userId);
    const name = input.name?.trim();
    if (!name) throw new BadRequestException('菜品名称不能为空');
    const timestamp = now();
    const item: MenuItem = {
      id: randomUUID(),
      roomId,
      name,
      description: input.description?.trim(),
      imageUrl: input.imageUrl?.trim(),
      tags: input.tags ?? [],
      options: input.options ?? [],
      available: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.menuItems.set(item.id, item);
    return item;
  }

  updateMenuItem(userId: string, itemId: string, input: UpdateMenuItemDto) {
    const item = this.menuItems.get(itemId);
    if (!item) throw new NotFoundException('菜品不存在');
    this.requireOwner(item.roomId, userId);
    Object.assign(item, {
      ...input,
      name: input.name?.trim() || item.name,
      updatedAt: now(),
    });
    return item;
  }

  createOrder(userId: string, roomId: string, input: CreateOrderDto, idempotencyKey?: string) {
    const room = this.requireMember(roomId, userId);
    this.assertRoomWritable(room);
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new BadRequestException('订单至少需要选择一道菜品');
    }
    if (idempotencyKey) {
      const existing = [...this.orders.values()].find(
        (order) => order.roomId === roomId && order.userId === userId && order.idempotencyKey === idempotencyKey,
      );
      if (existing) return existing;
    }
    const existing = [...this.orders.values()].find(
      (order) => order.roomId === roomId && order.userId === userId && order.status !== 'CANCELLED',
    );
    if (existing) throw new ConflictException('你已经提交过订单，请修改现有订单');
    const order = this.buildOrder(userId, room, input, idempotencyKey);
    this.orders.set(order.id, order);
    return order;
  }

  updateOrder(userId: string, orderId: string, input: UpdateOrderDto) {
    const order = this.orders.get(orderId);
    if (!order) throw new NotFoundException('订单不存在');
    const room = this.getRoomEntity(order.roomId);
    const isOwner = room.ownerId === userId;
    if (order.userId !== userId && !isOwner) throw new ForbiddenException('无权修改此订单');
    if (input.items) {
      this.assertRoomWritable(room);
      order.items = this.resolveOrderItems(room.id, input.items);
    }
    if (input.status) {
      if (!isOwner && input.status !== 'CANCELLED') throw new ForbiddenException('只有发起人可以更新处理状态');
      order.status = input.status;
    }
    order.updatedAt = now();
    return order;
  }

  cancelOrder(userId: string, orderId: string) {
    return this.updateOrder(userId, orderId, { status: 'CANCELLED' });
  }

  getOrderSummary(userId: string, roomId: string) {
    this.requireMember(roomId, userId);
    const orders = [...this.orders.values()].filter((order) => order.roomId === roomId && order.status !== 'CANCELLED');
    const byItem = new Map<string, { menuItemId: string; name: string; quantity: number; notes: string[] }>();
    for (const order of orders) {
      for (const item of order.items) {
        const summary = byItem.get(item.menuItemId) ?? { menuItemId: item.menuItemId, name: item.name, quantity: 0, notes: [] };
        summary.quantity += item.quantity;
        if (item.note) summary.notes.push(`${order.nickname}: ${item.note}`);
        byItem.set(item.menuItemId, summary);
      }
    }
    return { roomId, orderCount: orders.length, orders, items: [...byItem.values()] };
  }

  closeRoom(userId: string, roomId: string) {
    const room = this.requireOwner(roomId, userId);
    room.status = 'CLOSED';
    return this.serializeRoom(room);
  }

  updateRoomStatus(userId: string, roomId: string, input: UpdateRoomStatusDto) {
    const room = this.requireOwner(roomId, userId);
    if (room.status === 'OPEN') throw new ConflictException('请先关闭点单');
    room.status = input.status;
    return this.serializeRoom(room);
  }

  private buildOrder(userId: string, room: Room, input: CreateOrderDto, idempotencyKey?: string): Order {
    const member = room.members.get(userId)!;
    const timestamp = now();
    return {
      id: randomUUID(),
      roomId: room.id,
      userId,
      nickname: member.nickname,
      items: this.resolveOrderItems(room.id, input.items),
      status: 'SUBMITTED',
      idempotencyKey,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  }

  private resolveOrderItems(roomId: string, items: { menuItemId: string; quantity: number; option?: string; note?: string }[]) {
    return items.map((input) => {
      const menuItem = this.menuItems.get(input.menuItemId);
      if (!menuItem || menuItem.roomId !== roomId) throw new BadRequestException('订单包含无效菜品');
      if (!menuItem.available) throw new ConflictException(`菜品“${menuItem.name}”已下架`);
      if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 99) {
        throw new BadRequestException('菜品数量必须是 1 到 99 的整数');
      }
      if (input.option && !menuItem.options.includes(input.option)) throw new BadRequestException('菜品规格无效');
      return { menuItemId: menuItem.id, name: menuItem.name, quantity: input.quantity, option: input.option, note: input.note?.trim() };
    });
  }

  private parseDeadline(deadlineAt?: string) {
    if (!deadlineAt) return undefined;
    const timestamp = new Date(deadlineAt).getTime();
    if (!Number.isFinite(timestamp) || timestamp <= Date.now()) throw new BadRequestException('截止时间必须晚于当前时间');
    return new Date(timestamp).toISOString();
  }

  private assertRoomWritable(room: Room) {
    if (room.status !== 'OPEN') throw new ConflictException('房间已关闭，不能修改订单');
    if (room.deadlineAt && new Date(room.deadlineAt).getTime() <= Date.now()) {
      room.status = 'CLOSED';
      throw new ConflictException('已超过点单截止时间');
    }
  }

  private requireMember(roomId: string, userId: string) {
    const room = this.getRoomEntity(roomId);
    if (!room.members.has(userId)) throw new ForbiddenException('请先加入点单房间');
    return room;
  }

  private requireOwner(roomId: string, userId: string) {
    const room = this.requireMember(roomId, userId);
    if (room.ownerId !== userId) throw new ForbiddenException('只有发起人可以执行此操作');
    return room;
  }

  private getRoomEntity(roomId: string) {
    const room = this.rooms.get(roomId);
    if (!room) throw new NotFoundException('点单房间不存在');
    return room;
  }

  private generateInviteCode() {
    let code = '';
    do code = randomBytes(4).toString('hex').slice(0, 6).toUpperCase(); while ([...this.rooms.values()].some((room) => room.inviteCode === code));
    return code;
  }

  private seedRoomMenu(roomId: string) {
    const timestamp = now();
    for (const catalogItem of this.catalogItems) {
      const item: MenuItem = {
        id: randomUUID(),
        roomId,
        name: catalogItem.name,
        description: catalogItem.description,
        tags: catalogItem.tags,
        options: [],
        available: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      this.menuItems.set(item.id, item);
    }
  }

  private serializeRoom(room: Room) {
    return { ...room, members: [...room.members.values()] };
  }
}
