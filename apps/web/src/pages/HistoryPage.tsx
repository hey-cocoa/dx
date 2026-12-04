import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { api } from '../lib/api'
import { formatTime } from '../lib/format'
import { useAuth } from '../state/auth'
import { ORDER_STATUS_META, type Order } from '../types'

export default function HistoryPage() {
  const { user, isAdmin, logout } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!user) {
      setOrders([])
      return
    }
    setLoading(true)
    setError('')
    try {
      setOrders(await api.listMyOrders())
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    load()
  }, [load])

  // 管理员不看个人记录，直接进后台
  if (isAdmin) {
    return <Navigate to="/admin" replace />
  }

  // 未登录：引导登录
  if (!user) {
    return (
      <>
        <div className="page-title">
          <h2>我的点菜记录</h2>
        </div>
        <div className="empty">
          <span className="empty-icon">🔐</span>
          <p>登录后才能查看你的点菜记录</p>
          <Link
            to="/login?redirect=/history"
            className="btn-primary"
            style={{ display: 'inline-block', width: 'auto', padding: '11px 30px', textDecoration: 'none' }}
          >
            登录 / 注册
          </Link>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="page-title">
        <h2>我的点菜记录</h2>
        <button type="button" className="icon-btn" onClick={load} aria-label="刷新">
          🔄
        </button>
      </div>

      <div className="user-bar">
        <span className="user-avatar">👤</span>
        <span className="user-name">{user.username}</span>
        {isAdmin && <span className="user-role">管理员</span>}
        <button type="button" className="logout-btn" onClick={logout}>
          退出登录
        </button>
      </div>

      {loading && <div className="loading">加载中…</div>}
      {error && <div className="error-box">加载失败：{error}</div>}

      {!loading && !error && orders.length === 0 && (
        <div className="empty">
          <span className="empty-icon">📭</span>
          <p>
            还没有点菜记录
            <br />
            去看看今天有什么好吃的吧
          </p>
          <Link
            to="/menu"
            className="btn-primary"
            style={{ display: 'inline-block', width: 'auto', padding: '11px 30px', textDecoration: 'none' }}
          >
            去点菜
          </Link>
        </div>
      )}

      <div className="order-list">
        {orders.map((o) => (
          <div className="order-card" key={o.id}>
            <div className="order-head">
              <div>
                <div className="order-nickname">{o.nickname}</div>
                <div className="order-time">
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
          </div>
        ))}
      </div>
    </>
  )
}
