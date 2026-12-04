import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, Navigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useCart } from '../state/cart'
import { useAuth } from '../state/auth'
import type { Category, Dish } from '../types'
import DishThumb from '../components/DishThumb'

export default function MenuPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { lines, add, decrease, clear, totalCount, totalKinds } = useCart()
  const { user, isAdmin } = useAuth()

  const [categories, setCategories] = useState<Category[]>([])
  const [dishes, setDishes] = useState<Dish[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeCat, setActiveCat] = useState('')

  const [sheetOpen, setSheetOpen] = useState(false)
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [successId, setSuccessId] = useState<string | null>(null)
  const [toast, setToast] = useState('')

  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    let alive = true
    api
      .getMenu()
      .then(({ categories, dishes }) => {
        if (!alive) return
        setCategories(categories)
        setDishes(dishes)
        // 支持从首页分类快捷入口带 ?cat= 直达对应分类
        const catParam = searchParams.get('cat')
        const initial =
          categories.find((c) => c.id === catParam)?.id ?? categories[0]?.id ?? ''
        if (initial) setActiveCat(initial)
      })
      .catch((e) => alive && setError(String((e as Error)?.message ?? e)))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 切换分类时右侧列表回到顶部
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 })
  }, [activeCat])

  const visibleDishes = useMemo(
    () => dishes.filter((d) => !activeCat || d.category_id === activeCat),
    [dishes, activeCat],
  )

  const activeCategory = categories.find((c) => c.id === activeCat)

  const qtyOf = (id: string) => lines.find((l) => l.dish.id === id)?.quantity ?? 0

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 1800)
  }

  const openSheet = () => {
    if (totalCount === 0) {
      showToast('先选几道想吃的菜吧')
      return
    }
    if (!user) {
      showToast('请先登录后再下单')
      navigate('/login?redirect=/menu')
      return
    }
    setSubmitError('')
    setSheetOpen(true)
  }

  const submit = async () => {
    if (lines.length === 0 || submitting) return
    if (!user) {
      navigate('/login?redirect=/menu')
      return
    }
    setSubmitting(true)
    setSubmitError('')
    try {
      const { id } = await api.submitOrder({
        nickname: user.username,
        note: note.trim(),
        items: lines.map((l) => ({
          dish_id: l.dish.id,
          dish_name: l.dish.name,
          emoji: l.dish.emoji,
          quantity: l.quantity,
        })),
      })
      clear()
      setNote('')
      setSheetOpen(false)
      setSuccessId(id)
    } catch (e) {
      setSubmitError(String((e as Error)?.message ?? e))
    } finally {
      setSubmitting(false)
    }
  }

  // 管理员不参与点菜，进入点菜页直接跳后台
  if (isAdmin) {
    return <Navigate to="/admin" replace />
  }

  return (
    <div className="menu-page">
      <header className="header">
        <h1>🍳 我的菜</h1>
        <p>今天想吃点啥？选好后提交给我，我来安排～</p>
      </header>

      <div className="menu-body">
        {/* 左侧分类竖栏 */}
        <aside className="cat-rail">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`cat-item${activeCat === c.id ? ' active' : ''}`}
              onClick={() => setActiveCat(c.id)}
            >
              <span className="cat-icon">{c.icon}</span>
              <span className="cat-name">{c.name}</span>
            </button>
          ))}
        </aside>

        {/* 右侧当前分类菜品 */}
        <main className="dish-panel" ref={panelRef}>
          {activeCategory && (
            <div className="panel-title">
              {activeCategory.icon} {activeCategory.name}
            </div>
          )}

          {loading && <div className="loading">菜单加载中…</div>}
          {error && <div className="error-box">菜单加载失败：{error}</div>}
          {!loading && !error && visibleDishes.length === 0 && (
            <div className="empty">
              <span className="empty-icon">🍽️</span>
              <p>这个分类还没有菜</p>
            </div>
          )}

          <div className="dish-list">
            {visibleDishes.map((d) => {
              const qty = qtyOf(d.id)
              return (
                <div className="dish-card" key={d.id}>
                  <DishThumb dish={d} className="dish-thumb--menu" />
                  <div className="dish-info">
                    <div className="dish-name">{d.name}</div>
                    <div className="dish-desc">{d.description}</div>
                    {d.tags && d.tags.length > 0 && (
                      <div className="dish-tags">
                        {d.tags.map((t) => (
                          <span className="tag" key={t}>
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="dish-right">
                    {qty === 0 ? (
                      <button type="button" className="add-btn" onClick={() => add(d)}>
                        加入
                      </button>
                    ) : (
                      <div className="stepper">
                        <button type="button" className="step-btn minus" onClick={() => decrease(d.id)}>
                          −
                        </button>
                        <span className="step-qty">{qty}</span>
                        <button type="button" className="step-btn" onClick={() => add(d)}>
                          ＋
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </main>
      </div>

      {totalCount > 0 && !sheetOpen && !successId && (
        <div className="cart-bar" onClick={openSheet}>
          <div className="cart-bar-inner">
            <div className="cart-bar-left">
              <span className="cart-badge">{totalCount}</span>
              <span>
                已选 {totalKinds} 种 · 共 {totalCount} 份
              </span>
            </div>
            <button type="button" className="cart-bar-btn">
              去下单
            </button>
          </div>
        </div>
      )}

      {sheetOpen && (
        <div className="mask" onClick={() => !submitting && setSheetOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <h3>确认点菜</h3>
              <button type="button" className="sheet-close" onClick={() => setSheetOpen(false)}>
                ×
              </button>
            </div>
            <div className="sheet-body">
              {lines.map((l) => (
                <div className="cart-line" key={l.dish.id}>
                  <span className="cart-line-emoji">{l.dish.emoji}</span>
                  <span className="cart-line-name">{l.dish.name}</span>
                  <div className="stepper">
                    <button type="button" className="step-btn minus" onClick={() => decrease(l.dish.id)}>
                      −
                    </button>
                    <span className="step-qty">{l.quantity}</span>
                    <button type="button" className="step-btn" onClick={() => add(l.dish)}>
                      ＋
                    </button>
                  </div>
                </div>
              ))}

              <div className="field" style={{ marginTop: 14 }}>
                <label>下单人</label>
                <input value={user?.username ?? ''} readOnly />
              </div>
              <div className="field">
                <label>备注（口味、忌口等，可选）</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例如：少辣、不要香菜、两份打包…"
                  maxLength={200}
                />
              </div>
              {submitError && <div className="error-box">{submitError}</div>}
            </div>
            <div className="sheet-footer">
              <button type="button" className="btn-primary" disabled={submitting} onClick={submit}>
                {submitting ? '提交中…' : `提交点菜（共 ${totalCount} 份）`}
              </button>
            </div>
          </div>
        </div>
      )}

      {successId && (
        <div className="mask">
          <div className="sheet">
            <div className="success-panel">
              <div className="success-icon">🎉</div>
              <h3>提交成功！</h3>
              <p>
                订单号 {successId.slice(0, 8)}…
                <br />
                我会尽快确认，可在「我的记录」查看进度
              </p>
              <div className="btn-row">
                <button type="button" className="btn-ghost" onClick={() => setSuccessId(null)}>
                  继续点菜
                </button>
                <button type="button" className="btn-primary" onClick={() => navigate('/history')}>
                  查看记录
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
