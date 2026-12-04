import type { AuthUser, Category, Dish, Order, OrderStatus, SubmitOrderInput } from '../types'

// 本地演示模式：未配置 Supabase 时，用 localStorage 模拟同一套数据接口
// 数据只保存在当前浏览器，刷新不丢；配置 Supabase 后自动切换到云端

const STORAGE_KEY = 'kitchen_demo_db_v1'

interface DemoUser {
  id: string
  username: string
  password: string
  isAdmin: boolean
}

interface DemoDB {
  users: DemoUser[]
  currentUserId: string | null
  categories: Category[]
  dishes: Dish[]
  orders: Order[]
}

const seedCategories: Category[] = [
  { id: 'c1', name: '荤菜', icon: '🍖', sort_order: 1 },
  { id: 'c2', name: '素菜', icon: '🥬', sort_order: 2 },
  { id: 'c6', name: '凉菜', icon: '🥒', sort_order: 3 },
  { id: 'c3', name: '汤羹', icon: '🍲', sort_order: 4 },
  { id: 'c4', name: '主食', icon: '🍚', sort_order: 5 },
  { id: 'c5', name: '饮品甜品', icon: '🧋', sort_order: 6 },
]

const seedDishes: Dish[] = [
  { id: 'd1', category_id: 'c1', name: '红烧肉', description: '肥而不腻，入口即化，下饭神器', emoji: '🍖', tags: ['招牌', '下饭'], is_available: true, sort_order: 1 },
  { id: 'd2', category_id: 'c1', name: '可乐鸡翅', description: '甜咸口，色泽红亮，小朋友最爱', emoji: '🍗', tags: ['人气'], is_available: true, sort_order: 2 },
  { id: 'd3', category_id: 'c1', name: '番茄炖牛腩', description: '酸甜浓郁，牛腩软烂', emoji: '🥘', tags: ['炖菜'], is_available: true, sort_order: 3 },
  { id: 'd4', category_id: 'c2', name: '番茄炒蛋', description: '家常经典，酸甜开胃', emoji: '🍅', tags: ['快手'], is_available: true, sort_order: 1 },
  { id: 'd5', category_id: 'c2', name: '麻婆豆腐', description: '麻辣鲜香，嫩豆腐一夹就碎', emoji: '🌶️', tags: ['下饭', '微辣'], is_available: true, sort_order: 2 },
  { id: 'd6', category_id: 'c2', name: '蒜蓉西兰花', description: '清爽脆嫩，蒜香浓郁', emoji: '🥦', tags: ['清淡'], is_available: true, sort_order: 3 },
  { id: 'd7', category_id: 'c2', name: '酸辣土豆丝', description: '爽脆开胃，酸辣过瘾', emoji: '🥔', tags: ['酸辣'], is_available: true, sort_order: 4 },
  { id: 'd8', category_id: 'c6', name: '凉拌黄瓜', description: '清脆爽口，解腻小菜', emoji: '🥒', tags: ['凉菜'], is_available: true, sort_order: 5 },
  { id: 'd9', category_id: 'c3', name: '玉米排骨汤', description: '清甜暖胃，排骨脱骨', emoji: '🌽', tags: ['炖汤'], is_available: true, sort_order: 1 },
  { id: 'd10', category_id: 'c3', name: '紫菜蛋花汤', description: '三分钟快手汤，鲜香味美', emoji: '🥣', tags: ['快手'], is_available: true, sort_order: 2 },
  { id: 'd11', category_id: 'c4', name: '蛋炒饭', description: '粒粒分明，蛋香十足', emoji: '🍚', tags: ['主食'], is_available: true, sort_order: 1 },
  { id: 'd12', category_id: 'c4', name: '葱油拌面', description: '葱香浓郁，简单却惊艳', emoji: '🍜', tags: ['主食'], is_available: true, sort_order: 2 },
  { id: 'd13', category_id: 'c5', name: '红糖冰粉', description: '滑溜溜解辣甜品，配山楂碎', emoji: '🍧', tags: ['甜品'], is_available: true, sort_order: 1 },
  { id: 'd14', category_id: 'c5', name: '柠檬蜂蜜水', description: '酸甜清爽，冰镇更好喝', emoji: '🍋', tags: ['饮品'], is_available: true, sort_order: 2 },
]

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function seed(): DemoDB {
  return {
    // 演示模式内置一个管理员：admin / admin123（用户名等于 admin 即管理员）
    users: [{ id: 'demo-admin', username: 'admin', password: 'admin123', isAdmin: true }],
    currentUserId: null,
    categories: seedCategories,
    dishes: seedDishes,
    orders: [],
  }
}

function load(): DemoDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const db = JSON.parse(raw) as Partial<DemoDB>
      if (db && Array.isArray(db.dishes) && Array.isArray(db.orders)) {
        return {
          users: Array.isArray(db.users) ? db.users : [],
          currentUserId: db.currentUserId ?? null,
          categories: Array.isArray(db.categories) && db.categories.length > 0 ? db.categories : seedCategories,
          dishes: db.dishes,
          orders: db.orders,
        }
      }
    }
  } catch {
    // 数据损坏时重建
  }
  const db = seed()
  save(db)
  return db
}

function save(db: DemoDB) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

function currentUser(db: DemoDB): DemoUser | undefined {
  return db.users.find((u) => u.id === db.currentUserId)
}

function toAuthUser(u: DemoUser): AuthUser {
  return { id: u.id, username: u.username, email: `${u.username.toLowerCase()}@kitchen.local` }
}

export const demoApi = {
  mode: 'demo' as const,

  // ========== 认证 ==========

  async getCurrentUser(): Promise<AuthUser | null> {
    const u = currentUser(load())
    return u ? toAuthUser(u) : null
  },

  async register(username: string, password: string): Promise<AuthUser> {
    const db = load()
    const name = username.trim()
    if (!/^[a-zA-Z0-9_-]{2,20}$/.test(name)) throw new Error('名称需为 2-20 位字母、数字、下划线或连字符')
    if (password.length < 6) throw new Error('密码至少 6 位')
    if (db.users.some((u) => u.username.toLowerCase() === name.toLowerCase())) {
      throw new Error('该名称已被注册，请直接登录')
    }
    const user: DemoUser = {
      id: uuid(),
      username: name,
      password,
      isAdmin: name.toLowerCase() === 'admin',
    }
    db.users.push(user)
    db.currentUserId = user.id
    save(db)
    return toAuthUser(user)
  },

  async login(username: string, password: string): Promise<AuthUser> {
    const db = load()
    const name = username.trim()
    const user = db.users.find((u) => u.username.toLowerCase() === name.toLowerCase())
    if (!user || user.password !== password) throw new Error('名称或密码错误')
    db.currentUserId = user.id
    save(db)
    return toAuthUser(user)
  },

  async logout(): Promise<void> {
    const db = load()
    db.currentUserId = null
    save(db)
  },

  async isAdmin(): Promise<boolean> {
    return Boolean(currentUser(load())?.isAdmin)
  },

  // ========== 菜单 ==========

  async getMenu(): Promise<{ categories: Category[]; dishes: Dish[] }> {
    const db = load()
    return {
      categories: [...db.categories].sort((a, b) => a.sort_order - b.sort_order),
      dishes: db.dishes.filter((d) => d.is_available).sort((a, b) => a.sort_order - b.sort_order),
    }
  },

  // ========== 订单 ==========

  async submitOrder(input: SubmitOrderInput): Promise<{ id: string }> {
    const db = load()
    const me = currentUser(db)
    if (!me) throw new Error('请先登录后再下单')
    const now = new Date().toISOString()
    const order: Order = {
      id: uuid(),
      user_id: me.id,
      nickname: input.nickname?.trim() || me.username,
      note: input.note?.trim() || null,
      status: 'submitted',
      total_items: input.items.reduce((sum, i) => sum + i.quantity, 0),
      created_at: now,
      order_items: input.items.map((i) => ({
        id: uuid(),
        order_id: '',
        dish_id: i.dish_id,
        dish_name: i.dish_name,
        emoji: i.emoji,
        quantity: i.quantity,
        note: i.note ?? null,
      })),
    }
    order.order_items!.forEach((it) => (it.order_id = order.id))
    db.orders.unshift(order)
    save(db)
    return { id: order.id }
  },

  async listMyOrders(): Promise<Order[]> {
    const db = load()
    const me = currentUser(db)
    if (!me) return []
    return db.orders
      .filter((o) => o.user_id === me.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  },

  async adminListOrders(): Promise<Order[]> {
    const db = load()
    return [...db.orders].sort((a, b) => b.created_at.localeCompare(a.created_at))
  },

  async adminUpdateStatus(id: string, status: OrderStatus): Promise<void> {
    const db = load()
    const order = db.orders.find((o) => o.id === id)
    if (order) {
      order.status = status
      save(db)
    }
  },

  // ========== 菜品管理 ==========

  async adminListDishes(): Promise<Dish[]> {
    const db = load()
    return [...db.dishes].sort((a, b) => a.sort_order - b.sort_order)
  },

  async adminUpsertDish(dish: Partial<Dish> & { name: string; category_id: string }): Promise<Dish> {
    const db = load()
    const base: Dish = {
      id: dish.id ?? uuid(),
      category_id: dish.category_id,
      name: dish.name.trim(),
      description: dish.description ?? '',
      emoji: dish.emoji?.trim() || '🍽️',
      tags: dish.tags ?? [],
      is_available: dish.is_available ?? true,
      sort_order: dish.sort_order ?? 0,
      image_url: dish.image_url ?? null,
      ingredients: dish.ingredients ?? [],
      seasonings: dish.seasonings ?? [],
      steps: dish.steps ?? [],
    }
    const idx = db.dishes.findIndex((d) => d.id === base.id)
    if (idx >= 0) {
      db.dishes[idx] = base
    } else {
      db.dishes.push(base)
    }
    save(db)
    return base
  },

  async adminDeleteDish(id: string): Promise<void> {
    const db = load()
    db.dishes = db.dishes.filter((d) => d.id !== id)
    save(db)
  },
}
