import { ConflictException, ForbiddenException } from '@nestjs/common';
import { OrderingService } from './ordering.service';

describe('OrderingService', () => {
  it('returns catalog categories and category items', () => {
    const service = new OrderingService();

    expect(service.getCatalogCategories()).toHaveLength(6);
    expect(service.getCatalogItems('dinner').every((item) => item.categoryId === 'dinner')).toBe(true);
    expect(service.getFeaturedCatalogItems().length).toBeGreaterThan(0);
  });

  it('supports submitting a selection without a room', () => {
    const service = new OrderingService();
    const user = service.quickLogin({ nickname: '小红' });
    const item = service.getFeaturedCatalogItems()[0];

    const selection = service.createDirectSelection(user.id, {
      items: [{ catalogItemId: item.id, quantity: 2, note: '周末想吃' }],
    });

    expect(selection.items[0]).toMatchObject({ catalogItemId: item.id, quantity: 2, note: '周末想吃' });
    expect(service.getMyDirectSelection(user.id)?.id).toBe(selection.id);
  });

  it('creates a room, menu item, order and summary', () => {
    const service = new OrderingService();
    const owner = service.quickLogin({ nickname: '小明' });
    const room = service.createRoom(owner.id, { name: '周五聚餐' });
    expect(service.getMenu(owner.id, room.id).length).toBeGreaterThan(0);
    const item = service.createMenuItem(owner.id, room.id, { name: '宫保鸡丁', options: ['微辣'] });
    const guest = service.quickLogin({ nickname: '小红' });

    service.joinRoom(guest.id, room.id, { inviteCode: room.inviteCode });
    service.createOrder(guest.id, room.id, { items: [{ menuItemId: item.id, quantity: 2, option: '微辣', note: '少油' }] });

    const summary = service.getOrderSummary(owner.id, room.id);
    expect(summary.orderCount).toBe(1);
    expect(summary.items).toEqual([{ menuItemId: item.id, name: '宫保鸡丁', quantity: 2, notes: ['小红: 少油'] }]);
  });

  it('rejects duplicate active orders from the same member', () => {
    const service = new OrderingService();
    const owner = service.quickLogin({ nickname: '小明' });
    const room = service.createRoom(owner.id, { name: '聚餐' });
    const item = service.createMenuItem(owner.id, room.id, { name: '可乐' });

    service.createOrder(owner.id, room.id, { items: [{ menuItemId: item.id, quantity: 1 }] });
    expect(() => service.createOrder(owner.id, room.id, { items: [{ menuItemId: item.id, quantity: 1 }] })).toThrow(ConflictException);
  });

  it('allows only the owner to manage menu and close room', () => {
    const service = new OrderingService();
    const owner = service.quickLogin({ nickname: '房主' });
    const guest = service.quickLogin({ nickname: '参与者' });
    const room = service.createRoom(owner.id, { name: '聚餐' });
    service.joinRoom(guest.id, room.id, { inviteCode: room.inviteCode });

    expect(() => service.createMenuItem(guest.id, room.id, { name: '不允许' })).toThrow(ForbiddenException);
    expect(() => service.closeRoom(guest.id, room.id)).toThrow(ForbiddenException);
  });

  it('returns the same order for a repeated idempotency key', () => {
    const service = new OrderingService();
    const owner = service.quickLogin({ nickname: '房主' });
    const room = service.createRoom(owner.id, { name: '聚餐' });
    const item = service.createMenuItem(owner.id, room.id, { name: '水' });
    const input = { items: [{ menuItemId: item.id, quantity: 1 }] };

    const first = service.createOrder(owner.id, room.id, input, 'request-1');
    const second = service.createOrder(owner.id, room.id, input, 'request-1');
    expect(second.id).toBe(first.id);
  });
});
