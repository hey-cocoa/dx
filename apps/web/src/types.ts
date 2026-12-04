// 与 Supabase 表结构保持一致（字段使用 snake_case）

export type OrderStatus = 'submitted' | 'confirmed' | 'done' | 'cancelled'

export interface Category {
  id: string
  name: string
  icon: string
  sort_order: number
}

export interface Dish {
  id: string
  category_id: string
  name: string
  description: string
  emoji: string
  tags: string[]
  is_available: boolean
  sort_order: number
  image_url?: string | null
  ingredients?: DishIngredient[] | null
  seasonings?: DishIngredient[] | null
  steps?: string[] | null
}

// 食材 / 调料：名称 + 用量（如 五花肉 500克、生抽 2勺）
export interface DishIngredient {
  name: string
  amount: string
}

export interface OrderItem {
  id?: string
  order_id?: string
  dish_id: string
  dish_name: string
  emoji: string
  quantity: number
  note?: string | null
}

export interface Order {
  id: string
  user_id?: string
  nickname: string
  note?: string | null
  status: OrderStatus
  total_items: number
  created_at: string
  order_items?: OrderItem[]
}

export interface SubmitItemInput {
  dish_id: string
  dish_name: string
  emoji: string
  quantity: number
  note?: string | null
}

export interface SubmitOrderInput {
  nickname: string
  note: string
  items: SubmitItemInput[]
}

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; cls: string }> = {
  submitted: { label: '待接单', cls: 'st-submitted' },
  confirmed: { label: '制作中', cls: 'st-confirmed' },
  done: { label: '已完成', cls: 'st-done' },
  cancelled: { label: '已取消', cls: 'st-cancelled' },
}

// 登录用户（用户名 + 密码，底层映射到 Supabase 邮箱账号）
export interface AuthUser {
  id: string
  username: string
  email: string
}
