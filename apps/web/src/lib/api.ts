import { supabase, isSupabaseConfigured } from './supabase'
import { demoApi } from './demo'
import { compressImage } from './image'
import type { AuthUser, Category, Dish, Order, OrderStatus, SubmitOrderInput } from '../types'

// 统一数据访问层：配置了 Supabase 走云端，否则走本地演示模式
export const mode: 'supabase' | 'demo' = isSupabaseConfigured ? 'supabase' : 'demo'

// 登录名规则：2-20 位字母/数字/下划线/连字符（Supabase 邮箱本地部分需 ASCII，故不允许中文登录名）
export const USERNAME_RE = /^[a-zA-Z0-9_-]{2,20}$/

// 用户名 -> 内部邮箱。Supabase 原生只认邮箱，这里做一层映射，用户全程只填名称
export function toInternalEmail(username: string): string {
  return `${username.trim().toLowerCase()}@kitchen.local`
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('already registered')) return '该名称已被注册，请直接登录'
  if (m.includes('invalid login credentials')) return '名称或密码错误'
  if (m.includes('email not confirmed')) return '账号尚未激活：请在 Supabase 后台关闭「邮箱确认」后重试'
  if (m.includes('password should be at least')) return '密码至少需要 6 位'
  if (m.includes('email address is invalid') || m.includes('invalid email')) return '名称格式不正确（2-20 位字母、数字、下划线或连字符）'
  if (m.includes('rate limit') || m.includes('too many requests')) return '操作太频繁，请稍后再试'
  return message
}

function userFromSession(user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> }): AuthUser {
  const email = user.email ?? ''
  const username = (user.user_metadata?.display_name as string) || email.split('@')[0] || user.id
  return { id: user.id, username, email }
}

// 旧版本曾使用匿名登录；匿名会话没有正式邮箱，不算登录账号
function isAnonymousUser(u: { email?: string | null; is_anonymous?: boolean }): boolean {
  return u.is_anonymous === true || !u.email
}

export const api = {
  mode,

  // ========== 账号认证 ==========

  async getCurrentUser(): Promise<AuthUser | null> {
    if (!supabase) return demoApi.getCurrentUser()
    const { data } = await supabase.auth.getSession()
    const u = data.session?.user
    if (!u) return null
    if (isAnonymousUser(u)) {
      // 清掉旧版匿名残留会话，避免被误判为已登录而绕过注册
      await supabase.auth.signOut().catch(() => {})
      return null
    }
    return userFromSession(u)
  },

  async register(username: string, password: string): Promise<AuthUser> {
    if (!supabase) return demoApi.register(username, password)
    const email = toInternalEmail(username)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: username.trim() } },
    })
    if (error) throw new Error(translateAuthError(error.message))
    if (!data.user) throw new Error('注册失败，请确认已在 Supabase 后台关闭「邮箱确认」')
    // 关闭邮箱确认时 signUp 会直接返回 session；若没有则补一次登录
    if (!data.session) {
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password })
      if (signInErr) throw new Error(translateAuthError(signInErr.message))
    }
    return api.getCurrentUser() as Promise<AuthUser>
  },

  async login(username: string, password: string): Promise<AuthUser> {
    if (!supabase) return demoApi.login(username, password)
    const email = toInternalEmail(username)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(translateAuthError(error.message))
    return api.getCurrentUser() as Promise<AuthUser>
  },

  async logout(): Promise<void> {
    if (!supabase) return demoApi.logout()
    await supabase.auth.signOut()
  },

  // 订阅登录状态变化，返回取消订阅函数
  onAuthStateChange(cb: (user: AuthUser | null) => void): () => void {
    if (!supabase) return () => {}
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user
      if (!u || isAnonymousUser(u)) {
        cb(null)
        return
      }
      cb(userFromSession(u))
    })
    return () => data.subscription.unsubscribe()
  },

  async isAdmin(): Promise<boolean> {
    if (!supabase) return demoApi.isAdmin()
    const { data: sessionData } = await supabase.auth.getSession()
    if (!sessionData.session) return false
    // 通过 security definer 函数判断，绕过 admin_emails 表的 RLS（该表不对前端开放读取）
    const { data, error } = await supabase.rpc('is_admin')
    if (error) throw error
    return Boolean(data)
  },

  // ========== 菜单（公开可读，未登录也能浏览） ==========

  async getMenu(): Promise<{ categories: Category[]; dishes: Dish[] }> {
    if (!supabase) return demoApi.getMenu()
    const [categoryRes, dishRes] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('dishes').select('*').eq('is_available', true).order('sort_order'),
    ])
    if (categoryRes.error) throw categoryRes.error
    if (dishRes.error) throw dishRes.error
    return { categories: categoryRes.data ?? [], dishes: dishRes.data ?? [] }
  },

  // ========== 订单（需登录） ==========

  async submitOrder(input: SubmitOrderInput): Promise<{ id: string }> {
    if (!supabase) return demoApi.submitOrder(input)
    const { data, error } = await supabase.rpc('submit_order', {
      p_nickname: input.nickname,
      p_note: input.note,
      p_items: input.items.map((i) => ({
        dish_id: i.dish_id,
        dish_name: i.dish_name,
        emoji: i.emoji,
        quantity: i.quantity,
        note: i.note ?? null,
      })),
    })
    if (error) throw error
    return { id: data as string }
  },

  async listMyOrders(): Promise<Order[]> {
    if (!supabase) return demoApi.listMyOrders()
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as Order[]
  },

  // ========== 管理员：订单 ==========

  async adminListOrders(): Promise<Order[]> {
    if (!supabase) return demoApi.adminListOrders()
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as Order[]
  },

  async adminUpdateStatus(id: string, status: OrderStatus): Promise<void> {
    if (!supabase) return demoApi.adminUpdateStatus(id, status)
    const { error } = await supabase.from('orders').update({ status }).eq('id', id)
    if (error) throw error
  },

  // ========== 管理员：菜品 ==========

  // 全部菜品（含已下架），用于后台管理
  async adminListDishes(): Promise<Dish[]> {
    if (!supabase) return demoApi.adminListDishes()
    const { data, error } = await supabase.from('dishes').select('*').order('sort_order')
    if (error) throw error
    return (data ?? []) as Dish[]
  },

  async adminUpsertDish(dish: Partial<Dish> & { name: string; category_id: string }): Promise<Dish> {
    if (!supabase) return demoApi.adminUpsertDish(dish)
    const payload = {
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
    if (dish.id) {
      const { data, error } = await supabase
        .from('dishes')
        .update(payload)
        .eq('id', dish.id)
        .select()
        .single()
      if (error) throw error
      return data as Dish
    }
    const { data, error } = await supabase.from('dishes').insert(payload).select().single()
    if (error) throw error
    return data as Dish
  },

  async adminDeleteDish(id: string): Promise<void> {
    if (!supabase) return demoApi.adminDeleteDish(id)
    const { error } = await supabase.from('dishes').delete().eq('id', id)
    if (error) throw error
  },

  // 上传菜品图片：云端传 Supabase Storage 并返回公开 URL；演示模式直接返回压缩后的 dataURL
  async uploadDishImage(file: File): Promise<string> {
    const { dataUrl, blob } = await compressImage(file)
    if (!supabase) return dataUrl

    const path = `dish-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
    const { error } = await supabase.storage
      .from('dish-images')
      .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600', upsert: true })
    if (error) {
      const msg = error.message.toLowerCase()
      if (msg.includes('bucket') || msg.includes('not found')) {
        throw new Error('图片桶 dish-images 不存在，请先在 Supabase 执行 add-dish-image.sql')
      }
      if (msg.includes('policy') || msg.includes('permission') || msg.includes('unauthorized')) {
        throw new Error('没有上传权限：请确认已用管理员账号登录，并执行过图片存储策略 SQL')
      }
      throw new Error(error.message)
    }
    const { data } = supabase.storage.from('dish-images').getPublicUrl(path)
    return data.publicUrl
  },
}
