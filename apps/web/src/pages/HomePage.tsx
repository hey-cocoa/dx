import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../state/auth'
import { formatTime } from '../lib/format'
import { ORDER_STATUS_META, type Category, type Dish, type Order } from '../types'
import DishThumb from '../components/DishThumb'

// 普通用户首页：欢迎区 + 开始点菜 + 今日招牌 + 分类速选 + 最近订单
// 「怎么点菜」为居中模态：未登录访客进入首页自动弹出，提供登录与稍后登录
export default function HomePage() {
  const navigate = useNavigate()
  const { user, isAdmin, loading: authLoading } = useAuth()

  const [categories, setCategories] = useState<Category[]>([])
  const [dishes, setDishes] = useState<Dish[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [showGuide, setShowGuide] = useState(false)

  useEffect(() => {
    let alive = true
    api
      .getMenu()
      .then(({ categories, dishes }) => {
        if (!alive) return
        setCategories(categories)
        setDishes(dishes)
      })
      .catch(() => {
        /* 首页菜单加载失败时静默，页面仍可展示流程与入口 */
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  const loadOrders = useCallback(async () => {
    if (!user) {
      setOrders([])
      return
    }
    try {
      setOrders(await api.listMyOrders())
    } catch {
      /* 订单加载失败不影响首页浏览 */
    }
  }, [user])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  // 进入首页时，未登录访客在「本次浏览器会话」内只自动弹一次；
  // 切换底部 tab、刷新页面都不再重复弹（关闭标签后重新打开会再弹一次）
  useEffect(() => {
    if (authLoading || isAdmin || user) return
    const KEY = 'kitchen_guide_shown_v1'
    if (sessionStorage.getItem(KEY)) return
    sessionStorage.setItem(KEY, '1')
    setShowGuide(true)
  }, [authLoading, isAdmin, user])

  // 招牌推荐：优先带「招牌/推荐/热销/人气/必点」标签的菜，否则按排序取前 6
  // 注意：useMemo 必须在任何条件 return 之前无条件调用，否则会触发 Hooks 顺序错误导致白屏
  const recommends = useMemo(() => {
    const hot = dishes.filter((d) =>
      (d.tags ?? []).some((t) => /招牌|推荐|热销|人气|必点/.test(t)),
    )
    const pool = hot.length > 0 ? hot : dishes
    return [...pool].sort((a, b) => a.sort_order - b.sort_order).slice(0, 6)
  }, [dishes])

  const recentOrders = orders.slice(0, 2)

  const goMenu = () => {
    setShowGuide(false)
    navigate('/menu')
  }
  const goLogin = () => {
    setShowGuide(false)
    navigate('/login?redirect=/menu')
  }
  // 稍后登录：关闭弹窗并留在首页浏览，不强制跳转
  const goLater = () => {
    setShowGuide(false)
  }

  // 管理员不看普通用户首页，直接进后台
  if (authLoading) return <div className="loading">加载中…</div>
  if (isAdmin) return <Navigate to="/admin" replace />

  return (
    <div className="home-page">
      {/* 顶部欢迎区 */}
      <section className="home-hero">
        <div className="home-hero-top">
          <span className="home-brand">🍳 我的菜</span>
          {user ? (
            <span className="home-user">👤 {user.username}</span>
          ) : (
            <Link to="/login?redirect=/home" className="home-login-btn">
              登录 / 注册
            </Link>
          )}
        </div>
        <h1>{user ? `你好，${user.username}` : '今天想吃点什么？'}</h1>
        <p>选好菜提交给我，我来安排～</p>
        <div className="home-hero-actions">
          <button type="button" className="home-cta" onClick={goMenu}>
            🍽️ 开始点菜
          </button>
          <Link to="/history" className="home-cta home-cta--ghost">
            📋 我的记录
          </Link>
        </div>
        <button type="button" className="home-guide-link" onClick={() => setShowGuide(true)}>
          第一次来？看看怎么点菜 ›
        </button>
      </section>

      {/* 今日招牌 */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>🔥 今日招牌</h2>
          <Link to="/menu" className="home-more">
            全部 ›
          </Link>
        </div>
        {loading ? (
          <div className="loading">菜单加载中…</div>
        ) : recommends.length === 0 ? (
          <div className="home-empty">暂时还没有上架菜品，稍后再来看看～</div>
        ) : (
          <div className="home-reco-scroll">
            {recommends.map((d) => (
              <Link key={d.id} to="/menu" className="home-reco-card">
                <DishThumb dish={d} className="home-reco-img" />
                <div className="home-reco-name">{d.name}</div>
                <div className="home-reco-desc">{d.description || '招牌好菜'}</div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 分类速选 */}
      <section className="home-section">
        <div className="home-section-head">
          <h2>🧭 按分类逛逛</h2>
        </div>
        <div className="home-cat-grid">
          {categories.map((c) => (
            <Link key={c.id} to={`/menu?cat=${c.id}`} className="home-cat-item">
              <span className="home-cat-icon">{c.icon}</span>
              <span className="home-cat-name">{c.name}</span>
            </Link>
          ))}
          {!loading && categories.length === 0 && (
            <div className="home-empty" style={{ gridColumn: '1 / -1' }}>
              暂无分类
            </div>
          )}
        </div>
      </section>

      {/* 最近订单（仅登录） */}
      {user && (
        <section className="home-section">
          <div className="home-section-head">
            <h2>📋 最近订单</h2>
            <Link to="/history" className="home-more">
              全部 ›
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="home-empty">还没有订单，去点几道吧～</div>
          ) : (
            <div className="home-order-list">
              {recentOrders.map((o) => {
                const items = o.order_items ?? []
                return (
                  <Link key={o.id} to="/history" className="home-order-card">
                    <div className="home-order-top">
                      <span className={`badge ${ORDER_STATUS_META[o.status].cls}`}>
                        {ORDER_STATUS_META[o.status].label}
                      </span>
                      <span className="home-order-time">
                        {formatTime(o.created_at)} · 共 {o.total_items} 份
                      </span>
                    </div>
                    <div className="home-order-items">
                      {items.slice(0, 3).map((it, i) => (
                        <span key={it.id ?? i} className="home-order-item">
                          {it.emoji} {it.dish_name}×{it.quantity}
                        </span>
                      ))}
                      {items.length > 3 && <span className="home-order-more">等 {items.length} 种</span>}
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      )}

      <div className="home-bottom-space" />

      {/* 怎么点菜居中模态 */}
      {showGuide && (
        <div className="mask guide-mask" onClick={() => setShowGuide(false)}>
          <div className="sheet guide-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <h3>怎么点菜</h3>
              <button type="button" className="sheet-close" onClick={() => setShowGuide(false)}>
                ×
              </button>
            </div>
            <div className="sheet-body">
              <div className="home-steps">
                <div className="home-step">
                  <span className="home-step-no">1</span>
                  <div>
                    <b>登录 / 注册</b>
                    <p>填名称和密码即可，无需邮箱</p>
                  </div>
                </div>
                <div className="home-step">
                  <span className="home-step-no">2</span>
                  <div>
                    <b>选菜下单</b>
                    <p>按分类挑菜、加入购物车，确认后提交订单</p>
                  </div>
                </div>
                <div className="home-step">
                  <span className="home-step-no">3</span>
                  <div>
                    <b>等待上菜</b>
                    <p>管理员接单制作，可在「我的记录」查看进度</p>
                  </div>
                </div>
              </div>
              {!user && <p className="guide-tip">登录后才能提交订单，也可以先逛逛菜品～</p>}
            </div>
            <div className="sheet-footer guide-footer">
              {user ? (
                <>
                  <button type="button" className="btn-primary" onClick={goMenu}>
                    开始点菜
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => setShowGuide(false)}>
                    关闭
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn-primary" onClick={goLogin}>
                    登录 / 注册
                  </button>
                  <button type="button" className="btn-ghost" onClick={goLater}>
                    稍后登录，先逛逛
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
