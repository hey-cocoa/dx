import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query, UnauthorizedException } from '@nestjs/common';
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
import { OrderingService } from './ordering.service';

@Controller()
export class OrderingController {
  constructor(private readonly orderingService: OrderingService) {}

  @Post('auth/quick-login')
  quickLogin(@Body() body: QuickLoginDto) {
    return { user: this.orderingService.quickLogin(body ?? {}), tokenType: 'user-id' };
  }

  @Get('catalog/categories')
  getCatalogCategories(@Headers('x-user-id') userId: string) {
    this.orderingService.getUser(this.requireUserId(userId));
    return this.orderingService.getCatalogCategories();
  }

  @Get('catalog/items')
  getCatalogItems(@Headers('x-user-id') userId: string, @Query('categoryId') categoryId?: string) {
    this.orderingService.getUser(this.requireUserId(userId));
    return this.orderingService.getCatalogItems(categoryId);
  }

  @Get('catalog/featured')
  getFeaturedCatalogItems(@Headers('x-user-id') userId: string) {
    this.orderingService.getUser(this.requireUserId(userId));
    return this.orderingService.getFeaturedCatalogItems();
  }

  @Post('selections')
  createDirectSelection(@Headers('x-user-id') userId: string, @Body() body: CreateSelectionDto) {
    return this.orderingService.createDirectSelection(this.requireUserId(userId), body);
  }

  @Get('selections/mine')
  getMyDirectSelection(@Headers('x-user-id') userId: string) {
    return this.orderingService.getMyDirectSelection(this.requireUserId(userId));
  }

  @Post('rooms')
  createRoom(@Headers('x-user-id') userId: string, @Body() body: CreateRoomDto) {
    return this.orderingService.createRoom(this.requireUserId(userId), body);
  }

  @Get('rooms/:roomId')
  getRoom(@Headers('x-user-id') userId: string, @Param('roomId') roomId: string) {
    return this.orderingService.getRoom(this.requireUserId(userId), roomId);
  }

  @Post('rooms/:roomId/join')
  joinRoom(@Headers('x-user-id') userId: string, @Param('roomId') roomId: string, @Body() body: JoinRoomDto) {
    return this.orderingService.joinRoom(this.requireUserId(userId), roomId, body ?? {});
  }

  @Post('rooms/:roomId/invites')
  createInvite(@Headers('x-user-id') userId: string, @Param('roomId') roomId: string) {
    return this.orderingService.createInvite(this.requireUserId(userId), roomId);
  }

  @Get('rooms/:roomId/menu')
  getMenu(@Headers('x-user-id') userId: string, @Param('roomId') roomId: string) {
    return this.orderingService.getMenu(this.requireUserId(userId), roomId);
  }

  @Post('rooms/:roomId/menu-items')
  createMenuItem(@Headers('x-user-id') userId: string, @Param('roomId') roomId: string, @Body() body: CreateMenuItemDto) {
    return this.orderingService.createMenuItem(this.requireUserId(userId), roomId, body);
  }

  @Patch('menu-items/:itemId')
  updateMenuItem(@Headers('x-user-id') userId: string, @Param('itemId') itemId: string, @Body() body: UpdateMenuItemDto) {
    return this.orderingService.updateMenuItem(this.requireUserId(userId), itemId, body);
  }

  @Post('rooms/:roomId/orders')
  createOrder(
    @Headers('x-user-id') userId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Param('roomId') roomId: string,
    @Body() body: CreateOrderDto,
  ) {
    return this.orderingService.createOrder(this.requireUserId(userId), roomId, body, idempotencyKey);
  }

  @Patch('orders/:orderId')
  updateOrder(@Headers('x-user-id') userId: string, @Param('orderId') orderId: string, @Body() body: UpdateOrderDto) {
    return this.orderingService.updateOrder(this.requireUserId(userId), orderId, body);
  }

  @Delete('orders/:orderId')
  cancelOrder(@Headers('x-user-id') userId: string, @Param('orderId') orderId: string) {
    return this.orderingService.cancelOrder(this.requireUserId(userId), orderId);
  }

  @Get('rooms/:roomId/order-summary')
  getOrderSummary(@Headers('x-user-id') userId: string, @Param('roomId') roomId: string) {
    return this.orderingService.getOrderSummary(this.requireUserId(userId), roomId);
  }

  @Post('rooms/:roomId/close')
  closeRoom(@Headers('x-user-id') userId: string, @Param('roomId') roomId: string) {
    return this.orderingService.closeRoom(this.requireUserId(userId), roomId);
  }

  @Patch('rooms/:roomId/status')
  updateRoomStatus(@Headers('x-user-id') userId: string, @Param('roomId') roomId: string, @Body() body: UpdateRoomStatusDto) {
    return this.orderingService.updateRoomStatus(this.requireUserId(userId), roomId, body);
  }

  private requireUserId(userId?: string) {
    if (!userId) throw new UnauthorizedException('缺少 x-user-id 请求头');
    return userId;
  }
}
