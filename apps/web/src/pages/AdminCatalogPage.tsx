import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../state/auth'
import type { Category, Dish } from '../types'

// 管理员专属「菜品大全」：只读浏览全部菜品，支持搜索 / 分类筛选 / 点击查看详情
export default function AdminCatalogPage() {
  const { user, loading: authLoading, isAdmin, logout } = useAuth()

  const [dishes, setDishes] = useState<Dish[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [keyword, setKeyword] = useState('')
  const [activeCat, setActiveCat] = useState<string>('all')
  const [selected, setSelected] = useState<Dish | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [dishRes, catRes] = await Promise.all([api.adminListDishes(), api.getMenu()])
      setDishes(dishRes)
      setCategories(catRes.categories)
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAdmin) load()
  }, [isAdmin, load])

  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? '未分类'
  const catIcon = (id: string) => categories.find((c) => c.id === id)?.icon ?? '🍽️'

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return dishes.filter((d) => {
      if (activeCat !== 'all' && d.category_id !== activeCat) return false
      if (!kw) return true
      const hay = [
        d.name,
        d.description,
        d.emoji,
        (d.tags ?? []).join(' '),
        catName(d.category_id),
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(kw)
    })
  }, [dishes, keyword, activeCat, categories])

  if (authLoading) {
    return <div className="loading">加载中…</div>
  }

  if (!user) {
    return (
      <div className="admin-login">
        <div className="login-card">
          <h2>管理员登录</h2>
          <p className="sub">登录管理员账号后可查看菜品大全</p>
          <Link
            to="/login?redirect=/admin/catalog"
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
          <p className="sub">菜品大全仅管理员可查看。请使用管理员账号登录。</p>
          <button type="button" className="btn-ghost" onClick={logout}>
            退出当前账号
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="catalog-page">
      <div className="admin-top">
        <h2>菜品大全</h2>
        <button type="button" className="logout-btn" onClick={logout}>
          退出登录
        </button>
      </div>

      <div className="catalog-search">
        <span className="catalog-search-icon">🔍</span>
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="搜索菜名、描述、标签…"
          maxLength={40}
        />
        {keyword && (
          <button type="button" className="catalog-search-clear" onClick={() => setKeyword('')}>
            ×
          </button>
        )}
      </div>

      <div className="catalog-cats">
        <button
          type="button"
          className={`catalog-cat-chip${activeCat === 'all' ? ' active' : ''}`}
          onClick={() => setActiveCat('all')}
        >
          全部
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`catalog-cat-chip${activeCat === c.id ? ' active' : ''}`}
            onClick={() => setActiveCat(c.id)}
          >
            {c.icon} {c.name}
          </button>
        ))}
      </div>

      <div className="catalog-count">
        共 {filtered.length} 道菜{keyword.trim() ? `（搜索“${keyword.trim()}”）` : ''}
      </div>

      {error && <div className="error-box">{error}</div>}
      {loading && <div className="loading">加载中…</div>}
      {!loading && filtered.length === 0 && (
        <div className="empty">
          <span className="empty-icon">🔍</span>
          <p>没有找到相关菜品</p>
        </div>
      )}

      <div className="catalog-grid">
        {filtered.map((d) => (
          <button key={d.id} type="button" className="catalog-card" onClick={() => setSelected(d)}>
            <div className="catalog-thumb">
              {d.image_url ? (
                <img src={d.image_url} alt={d.name} loading="lazy" />
              ) : (
                <span className="catalog-thumb-emoji">{d.emoji || '🍽️'}</span>
              )}
              {!d.is_available && <span className="catalog-off">已下架</span>}
            </div>
            <div className="catalog-card-body">
              <div className="catalog-card-name">{d.name}</div>
              <div className="catalog-card-meta">
                {catIcon(d.category_id)} {catName(d.category_id)}
              </div>
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div className="mask" onClick={() => setSelected(null)}>
          <div className="sheet catalog-detail-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <h3>菜品详情</h3>
              <button type="button" className="sheet-close" onClick={() => setSelected(null)}>
                ×
              </button>
            </div>
            <div className="sheet-body">
              <div className="catalog-detail-hero">
                {selected.image_url ? (
                  <img src={selected.image_url} alt={selected.name} />
                ) : (
                  <span className="catalog-detail-emoji">{selected.emoji || '🍽️'}</span>
                )}
              </div>

              <div className="catalog-detail-title-row">
                <h3>{selected.name}</h3>
                <span className={`catalog-status ${selected.is_available ? 'on' : 'off'}`}>
                  {selected.is_available ? '上架中' : '已下架'}
                </span>
              </div>
              <div className="catalog-detail-meta">
                {catIcon(selected.category_id)} {catName(selected.category_id)} · 排序{' '}
                {selected.sort_order}
              </div>

              {selected.description ? (
                <p className="catalog-detail-desc">{selected.description}</p>
              ) : (
                <p className="catalog-detail-desc muted">暂无描述</p>
              )}

              {selected.tags && selected.tags.length > 0 && (
                <div className="dish-tags">
                  {selected.tags.map((t) => (
                    <span className="tag" key={t}>
                      {t}
                    </span>
                  ))}
                </div>
              )}

              <div className="catalog-detail-id">编号：{selected.id.slice(0, 8)}</div>

              {selected.ingredients && selected.ingredients.length > 0 && (
                <section className="recipe-section">
                  <h4>🥬 食材</h4>
                  <div className="recipe-list">
                    {selected.ingredients.map((it, i) => (
                      <div className="recipe-row" key={`ing-${i}`}>
                        <span className="recipe-name">{it.name}</span>
                        {it.amount && <span className="recipe-amount">{it.amount}</span>}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {selected.seasonings && selected.seasonings.length > 0 && (
                <section className="recipe-section">
                  <h4>🧂 调料</h4>
                  <div className="recipe-list">
                    {selected.seasonings.map((it, i) => (
                      <div className="recipe-row" key={`sea-${i}`}>
                        <span className="recipe-name">{it.name}</span>
                        {it.amount && <span className="recipe-amount">{it.amount}</span>}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {selected.steps && selected.steps.length > 0 && (
                <section className="recipe-section">
                  <h4>👨‍🍳 制作过程</h4>
                  <ol className="recipe-steps">
                    {selected.steps.map((s, i) => (
                      <li key={`step-${i}`}>
                        <span className="recipe-step-no">{i + 1}</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {!selected.ingredients?.length && !selected.seasonings?.length && !selected.steps?.length && (
                <p className="catalog-detail-desc muted">这道菜还没有填写食材、调料和做法，可点下方按钮去编辑补充。</p>
              )}
            </div>
            <div className="sheet-footer">
              <Link
                to="/admin/dishes"
                className="btn-primary"
                style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}
                onClick={() => setSelected(null)}
              >
                去菜品管理编辑
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
