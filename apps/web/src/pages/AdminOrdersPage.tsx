import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { formatTime } from '../lib/format'
import { useAuth } from '../state/auth'
import { ORDER_STATUS_META, type Order, type OrderStatus } from '../types'

const FILTERS: { key: OrderStatus | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'submitted', label: '待接单' },
  { key: 'confirmed', label: '制作中' },
  { key: 'done', label: '已完成' },
  { key: 'cancelled', label: '已取消' },
]

export default function AdminOrdersPage() {
  const { user, loading: authLoading, isAdmin, logout } = useAuth()

  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all')
  const [actionId, setActionId] = useState('')
  const [actionError, setActionError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      setOrders(await api.adminListOrders())
    } catch (e) {
      setActionError(String((e as Error)?.message ?? e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAdmin) refresh()
  }, [isAdmin, refresh])

  const changeStatus = async (id: string, status: OrderStatus) => {
    if (actionId) return
    setActionId(id)
    setActionError('')
    try {
      await api.adminUpdateStatus(id, status)
      await refresh()
    } catch (e) {
      setActionError(String((e as Error)?.message ?? e))
    } finally {
      setActionId('')
    }
  }

  const filtered = useMemo(
    () => (filter === 'all' ? orders : orders.filter((o) => o.status === filter)),
    [orders, filter],
  )

  const todayCount = useMemo(() => {
    const today = new Date().toDateString()
    return orders.filter((o) => new Date(o.created_at).toDateString() === today).length
  }, [orders])

  const pendingCount = orders.filter((o) => o.status === 'submitted').length
  const totalItems = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total_items, 0)

  if (authLoading) {
    return <div className="loading">加载中…</div>
  }

  if (!user) {
    return (
      <div className="admin-login">
        <div className="login-card">
          <h2>管理员登录</h2>
          <p className="sub">登录管理员账号后可核销订单、管理菜品</p>
          <Link
            to="/login?redirect=/admin"
            className="btn-primary"
            style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}
          >
            去登录 / 注册
          </Link>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="admin-login">
        <div className="login-card">
          <h2>无管理员权限</h2>
          <p className="sub">
            当前账号「{user.username}」不是管理员。请使用管理员账号登录，或让管理员把你的名称加入
            admin_emails 名单。
          </p>
          <button type="button" className="btn-ghost" onClick={logout}>
            退出当前账号
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="admin-top">
        <h2>订单核销</h2>
        <button type="button" className="logout-btn" onClick={logout}>
          退出登录
        </button>
      </div>

      <div className="admin-hint">
        亲友下单后，先点「接单」开始制作；做好后点「核销完成」。取消的订单可在下方筛选查看。
      </div>

      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-num">{todayCount}</div>
          <div className="stat-label">今日订单</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">{pendingCount}</div>
          <div className="stat-label">待接单</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">{totalItems}</div>
          <div className="stat-label">累计份数</div>
        </div>
      </div>

      <div className="filter-row">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`filter-chip${filter === f.key ? ' active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {actionError && <div className="error-box">{actionError}</div>}
      {loading && <div className="loading">加载中…</div>}
      {!loading && filtered.length === 0 && (
        <div className="empty">
          <span className="empty-icon">🗒️</span>
          <p>暂无订单</p>
        </div>
      )}

      <div className="order-list">
        {filtered.map((o) => (
          <div className="order-card" key={o.id}>
            <div className="order-head">
              <div>
                <div className="order-nickname">{o.nickname}</div>
                <div className="order-time">
                  <span className="order-no">{o.id.slice(0, 8)}</span>
                  {formatTime(o.created_at)} · 共 {o.total_items} 份
                </div>
              </div>
              <span className={`badge ${ORDER_STATUS_META[o.status].cls}`}>
                {ORDER_STATUS_META[o.status].label}
              </span>
            </div>
            <div className="order-items">
              {(o.order_items ?? []).map((it, idx) => (
                <div className="order-item-row" key={it.id ?? idx}>
                  <span className="oi-emoji">{it.emoji}</span>
                  <span className="oi-name">{it.dish_name}</span>
                  <span className="oi-qty">×{it.quantity}</span>
                </div>
              ))}
            </div>
            {o.note && <div className="order-note">备注：{o.note}</div>}
            <div className="order-actions">
              {o.status === 'submitted' && (
                <button
                  type="button"
                  className="action-btn confirm"
                  disabled={actionId === o.id}
                  onClick={() => changeStatus(o.id, 'confirmed')}
                >
                  接单
                </button>
              )}
              {o.status === 'confirmed' && (
                <button
                  type="button"
                  className="action-btn done"
                  disabled={actionId === o.id}
                  onClick={() => changeStatus(o.id, 'done')}
                >
                  核销完成
                </button>
              )}
              {(o.status === 'submitted' || o.status === 'confirmed') && (
                <button
                  type="button"
                  className="action-btn cancel"
                  disabled={actionId === o.id}
                  onClick={() => changeStatus(o.id, 'cancelled')}
                >
                  取消订单
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
