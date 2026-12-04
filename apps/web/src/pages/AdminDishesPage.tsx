import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../state/auth'
import type { Category, Dish, DishIngredient } from '../types'
import DishThumb from '../components/DishThumb'

interface DishForm {
  id?: string
  name: string
  emoji: string
  category_id: string
  description: string
  sort_order: number
  tagsText: string
  is_available: boolean
  image_url: string
  ingredients: DishIngredient[]
  seasonings: DishIngredient[]
  steps: string[]
}

export default function AdminDishesPage() {
  const { user, loading: authLoading, isAdmin, logout } = useAuth()

  const [dishes, setDishes] = useState<Dish[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeCat, setActiveCat] = useState<string>('all')
  const [editing, setEditing] = useState<DishForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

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

  const filtered = useMemo(
    () => (activeCat === 'all' ? dishes : dishes.filter((d) => d.category_id === activeCat)),
    [dishes, activeCat],
  )

  const activeCategory = categories.find((c) => c.id === activeCat)

  const openCreate = () => {
    const maxSort = dishes.reduce((m, d) => Math.max(m, d.sort_order), 0)
    setFormError('')
    setEditing({
      name: '',
      emoji: '🍽️',
      category_id: activeCat !== 'all' ? activeCat : categories[0]?.id ?? '',
      description: '',
      sort_order: maxSort + 1,
      tagsText: '',
      is_available: true,
      image_url: '',
      ingredients: [],
      seasonings: [],
      steps: [],
    })
  }

  const openEdit = (d: Dish) => {
    setFormError('')
    setEditing({
      id: d.id,
      name: d.name,
      emoji: d.emoji,
      category_id: d.category_id,
      description: d.description,
      sort_order: d.sort_order,
      tagsText: (d.tags ?? []).join('、'),
      is_available: d.is_available,
      image_url: d.image_url ?? '',
      ingredients: (d.ingredients ?? []).map((x) => ({ name: x.name ?? '', amount: x.amount ?? '' })),
      seasonings: (d.seasonings ?? []).map((x) => ({ name: x.name ?? '', amount: x.amount ?? '' })),
      steps: (d.steps ?? []).map((s) => String(s)),
    })
  }

  const save = async (form: DishForm) => {
    if (!form.name.trim()) {
      setFormError('请填写菜品名称')
      return
    }
    if (!form.category_id) {
      setFormError('请选择分类')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const tags = form.tagsText
        .split(/[,，、\s]+/)
        .map((t) => t.trim())
        .filter(Boolean)
      await api.adminUpsertDish({
        id: form.id,
        name: form.name,
        emoji: form.emoji,
        category_id: form.category_id,
        description: form.description,
        sort_order: Number(form.sort_order) || 0,
        tags,
        is_available: form.is_available,
        image_url: form.image_url || null,
        ingredients: form.ingredients
          .filter((x) => x.name.trim())
          .map((x) => ({ name: x.name.trim(), amount: x.amount.trim() })),
        seasonings: form.seasonings
          .filter((x) => x.name.trim())
          .map((x) => ({ name: x.name.trim(), amount: x.amount.trim() })),
        steps: form.steps.map((s) => s.trim()).filter(Boolean),
      })
      setEditing(null)
      await load()
    } catch (e) {
      setFormError(String((e as Error)?.message ?? e))
    } finally {
      setSaving(false)
    }
  }

  const toggleAvailable = async (d: Dish) => {
    try {
      await api.adminUpsertDish({ ...d, is_available: !d.is_available })
      await load()
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    }
  }

  const remove = async (d: Dish) => {
    if (!window.confirm(`确定删除「${d.name}」吗？此操作不可恢复。`)) return
    try {
      await api.adminDeleteDish(d.id)
      await load()
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    }
  }

  if (authLoading) {
    return <div className="loading">加载中…</div>
  }

  if (!user) {
    return (
      <div className="admin-login">
        <div className="login-card">
          <h2>管理员登录</h2>
          <p className="sub">登录管理员账号后可管理菜品</p>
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
    <div className="menu-page admin-dishes-page">
      <div className="admin-top">
        <h2>菜品管理</h2>
        <button type="button" className="logout-btn" onClick={logout}>
          退出登录
        </button>
      </div>

      <div className="menu-body">
        {/* 左侧分类竖栏 */}
        <aside className="cat-rail">
          <button
            type="button"
            className={`cat-item${activeCat === 'all' ? ' active' : ''}`}
            onClick={() => setActiveCat('all')}
          >
            <span className="cat-icon">🍽️</span>
            <span className="cat-name">全部</span>
          </button>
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
        <main className="dish-panel">
          <div className="panel-head">
            <span className="panel-head-title">
              {activeCat === 'all' ? '全部菜品' : `${activeCategory?.icon ?? ''} ${activeCategory?.name ?? ''}`}
            </span>
            <button type="button" className="add-dish-mini" onClick={openCreate}>
              ＋ 新增
            </button>
          </div>

          {error && <div className="error-box">{error}</div>}
          {loading && <div className="loading">加载中…</div>}
          {!loading && filtered.length === 0 && (
            <div className="empty">
              <span className="empty-icon">🍽️</span>
              <p>该分类下还没有菜品，点右上角「新增」添加</p>
            </div>
          )}

          <div className="dish-admin-list">
            {filtered.map((d) => (
              <div className="dish-admin-card" key={d.id}>
                <div className="dish-admin-main">
                  <DishThumb dish={d} className="dish-thumb--admin" />
                  <div className="dish-admin-info">
                    <div className="dish-admin-name">
                      {d.name}
                      {!d.is_available && <span className="off-badge">已下架</span>}
                    </div>
                    <div className="dish-admin-meta">
                      {catName(d.category_id)} · 排序 {d.sort_order}
                    </div>
                    {d.description && <div className="dish-admin-desc">{d.description}</div>}
                  </div>
                </div>
                <div className="dish-admin-actions">
                  <button type="button" className="action-btn confirm" onClick={() => openEdit(d)}>
                    编辑
                  </button>
                  <button type="button" className="action-btn done" onClick={() => toggleAvailable(d)}>
                    {d.is_available ? '下架' : '上架'}
                  </button>
                  <button type="button" className="action-btn cancel" onClick={() => remove(d)}>
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>

      {editing && (
        <DishEditSheet
          initial={editing}
          categories={categories}
          saving={saving}
          error={formError}
          onSave={save}
          onClose={() => !saving && setEditing(null)}
        />
      )}
    </div>
  )
}

function DishEditSheet({
  initial,
  categories,
  saving,
  error,
  onSave,
  onClose,
}: {
  initial: DishForm
  categories: Category[]
  saving: boolean
  error: string
  onSave: (form: DishForm) => void
  onClose: () => void
}) {
  const [form, setForm] = useState<DishForm>(initial)
  const [uploading, setUploading] = useState(false)
  const [uploadErr, setUploadErr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const set = <K extends keyof DishForm>(key: K, value: DishForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const onPickFile = async (file: File) => {
    setUploading(true)
    setUploadErr('')
    try {
      const url = await api.uploadDishImage(file)
      set('image_url', url)
    } catch (e) {
      setUploadErr(String((e as Error)?.message ?? e))
    } finally {
      setUploading(false)
    }
  }

  // 食材 / 调料动态行
  const updateIngredient = (i: number, key: 'name' | 'amount', value: string) =>
    setForm((f) => ({
      ...f,
      ingredients: f.ingredients.map((it, idx) => (idx === i ? { ...it, [key]: value } : it)),
    }))
  const addIngredient = () =>
    setForm((f) => ({ ...f, ingredients: [...f.ingredients, { name: '', amount: '' }] }))
  const removeIngredient = (i: number) =>
    setForm((f) => ({ ...f, ingredients: f.ingredients.filter((_, idx) => idx !== i) }))

  const updateSeasoning = (i: number, key: 'name' | 'amount', value: string) =>
    setForm((f) => ({
      ...f,
      seasonings: f.seasonings.map((it, idx) => (idx === i ? { ...it, [key]: value } : it)),
    }))
  const addSeasoning = () =>
    setForm((f) => ({ ...f, seasonings: [...f.seasonings, { name: '', amount: '' }] }))
  const removeSeasoning = (i: number) =>
    setForm((f) => ({ ...f, seasonings: f.seasonings.filter((_, idx) => idx !== i) }))

  // 制作步骤
  const updateStep = (i: number, value: string) =>
    setForm((f) => ({ ...f, steps: f.steps.map((s, idx) => (idx === i ? value : s)) }))
  const addStep = () => setForm((f) => ({ ...f, steps: [...f.steps, ''] }))
  const removeStep = (i: number) =>
    setForm((f) => ({ ...f, steps: f.steps.filter((_, idx) => idx !== i) }))

  return (
    <div className="mask" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3>{initial.id ? '编辑菜品' : '新增菜品'}</h3>
          <button type="button" className="sheet-close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="sheet-body">
          <div className="field">
            <label>菜品名称</label>
            <input
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="例如：红烧肉"
              maxLength={30}
            />
          </div>

          <div className="field">
            <label>菜品图片（可选，不上传则显示表情图标）</label>
            <div className="img-uploader">
              {form.image_url ? (
                <div className="img-preview">
                  <img src={form.image_url} alt="菜品预览" />
                  <div className="img-preview-actions">
                    <button
                      type="button"
                      className="action-btn confirm"
                      disabled={uploading}
                      onClick={() => fileRef.current?.click()}
                    >
                      {uploading ? '上传中…' : '更换'}
                    </button>
                    <button
                      type="button"
                      className="action-btn cancel"
                      disabled={uploading}
                      onClick={() => set('image_url', '')}
                    >
                      移除
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="img-upload-box"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploading ? '图片上传中…' : '＋ 上传菜品图片'}
                  <span>建议正方形图片，会自动压缩</span>
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void onPickFile(f)
                  e.target.value = ''
                }}
              />
              {uploadErr && <div className="error-box">{uploadErr}</div>}
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label>表情图标</label>
              <input
                value={form.emoji}
                onChange={(e) => set('emoji', e.target.value)}
                placeholder="🍖"
                maxLength={4}
              />
            </div>
            <div className="field">
              <label>分类</label>
              <select value={form.category_id} onChange={(e) => set('category_id', e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label>描述</label>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="一句话介绍这道菜"
              maxLength={120}
            />
          </div>

          <div className="field">
            <label>🥬 食材（名称 + 用量，可选）</label>
            <div className="edit-rows">
              {form.ingredients.map((it, i) => (
                <div className="edit-row" key={`ing-${i}`}>
                  <input
                    value={it.name}
                    placeholder="食材，如 五花肉"
                    onChange={(e) => updateIngredient(i, 'name', e.target.value)}
                  />
                  <input
                    value={it.amount}
                    placeholder="用量，如 500克"
                    onChange={(e) => updateIngredient(i, 'amount', e.target.value)}
                  />
                  <button type="button" className="row-del" onClick={() => removeIngredient(i)} aria-label="删除">
                    ×
                  </button>
                </div>
              ))}
              <button type="button" className="add-row-btn" onClick={addIngredient}>
                ＋ 添加食材
              </button>
            </div>
          </div>

          <div className="field">
            <label>🧂 调料（名称 + 用量，可选）</label>
            <div className="edit-rows">
              {form.seasonings.map((it, i) => (
                <div className="edit-row" key={`sea-${i}`}>
                  <input
                    value={it.name}
                    placeholder="调料，如 生抽"
                    onChange={(e) => updateSeasoning(i, 'name', e.target.value)}
                  />
                  <input
                    value={it.amount}
                    placeholder="用量，如 2勺"
                    onChange={(e) => updateSeasoning(i, 'amount', e.target.value)}
                  />
                  <button type="button" className="row-del" onClick={() => removeSeasoning(i)} aria-label="删除">
                    ×
                  </button>
                </div>
              ))}
              <button type="button" className="add-row-btn" onClick={addSeasoning}>
                ＋ 添加调料
              </button>
            </div>
          </div>

          <div className="field">
            <label>👨‍🍳 制作过程（按顺序，每行一步）</label>
            <div className="edit-rows">
              {form.steps.map((s, i) => (
                <div className="edit-row edit-row--step" key={`step-${i}`}>
                  <span className="step-index">{i + 1}</span>
                  <textarea
                    rows={2}
                    value={s}
                    placeholder={`第 ${i + 1} 步，例如：五花肉冷水下锅，加姜片料酒焯水…`}
                    onChange={(e) => updateStep(i, e.target.value)}
                  />
                  <button type="button" className="row-del" onClick={() => removeStep(i)} aria-label="删除">
                    ×
                  </button>
                </div>
              ))}
              <button type="button" className="add-row-btn" onClick={addStep}>
                ＋ 添加步骤
              </button>
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label>排序（数字越小越靠前）</label>
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) => set('sort_order', Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label>标签（逗号分隔，可选）</label>
              <input
                value={form.tagsText}
                onChange={(e) => set('tagsText', e.target.value)}
                placeholder="招牌, 下饭"
              />
            </div>
          </div>
          <label className="switch-row">
            <input
              type="checkbox"
              checked={form.is_available}
              onChange={(e) => set('is_available', e.target.checked)}
            />
            <span>上架展示（关闭后顾客端看不到这道菜）</span>
          </label>
          {error && <div className="error-box">{error}</div>}
        </div>
        <div className="sheet-footer">
          <button
            type="button"
            className="btn-primary"
            disabled={saving || uploading}
            onClick={() => onSave(form)}
          >
            {saving ? '保存中…' : uploading ? '图片上传中…' : '保存'}
          </button>
        </div>
      </div>
    </div>
  )
}
