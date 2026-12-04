import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../state/auth'
import { api, mode } from '../lib/api'

export default function AuthPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = params.get('redirect') || '/home'
  const { user, loading, login, register } = useAuth()

  const [mode2, setMode2] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // 已登录就别停在登录页
  useEffect(() => {
    if (!loading && user) navigate(redirect, { replace: true })
  }, [user, loading, redirect, navigate])

  const submit = async () => {
    if (busy) return
    setError('')
    const name = username.trim()
    if (!/^[a-zA-Z0-9_-]{2,20}$/.test(name)) {
      setError('名称需为 2-20 位字母、数字、下划线或连字符')
      return
    }
    if (!password) {
      setError('请输入密码')
      return
    }
    // 登录不限制密码长度（管理员可能在后台设置较短密码）；注册仍要求至少 6 位
    if (mode2 === 'register' && password.length < 6) {
      setError('注册密码至少需要 6 位')
      return
    }
    if (mode2 === 'register' && password !== confirm) {
      setError('两次输入的密码不一致')
      return
    }
    setBusy(true)
    try {
      if (mode2 === 'login') {
        await login(name, password)
      } else {
        await register(name, password)
      }
      // 管理员登录后直接进后台；普通用户回来源页（若来源是 /admin 则回首页）
      const admin = await api.isAdmin().catch(() => false)
      const target = admin ? '/admin' : redirect.startsWith('/admin') ? '/home' : redirect
      navigate(target, { replace: true })
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">🍳</div>
        <h2>{mode2 === 'login' ? '登录' : '注册'}</h2>
        <p className="auth-sub">
          {mode2 === 'login' ? '登录后即可点菜、查看历史记录' : '填个名称和密码就能注册，无需邮箱'}
        </p>

        {mode === 'demo' && (
          <div className="demo-tip">演示模式：可用 admin / admin123 体验管理员，或注册新账号</div>
        )}

        <div className="field">
          <label>名称（登录用）</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="字母/数字，如 zhangsan"
            autoCapitalize="none"
            autoCorrect="off"
            maxLength={20}
          />
        </div>
        <div className="field">
          <label>密码</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="至少 6 位"
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </div>
        {mode2 === 'register' && (
          <div className="field">
            <label>确认密码</label>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="再输入一次密码"
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
          </div>
        )}

        {error && <div className="error-box">{error}</div>}

        <button type="button" className="btn-primary" disabled={busy} onClick={submit}>
          {busy ? '请稍候…' : mode2 === 'login' ? '登录' : '注册并登录'}
        </button>

        <div className="auth-switch">
          {mode2 === 'login' ? (
            <>
              还没有账号？
              <button
                type="button"
                onClick={() => {
                  setMode2('register')
                  setError('')
                }}
              >
                去注册
              </button>
            </>
          ) : (
            <>
              已有账号？
              <button
                type="button"
                onClick={() => {
                  setMode2('login')
                  setError('')
                }}
              >
                去登录
              </button>
            </>
          )}
        </div>

        <Link to="/menu" className="auth-back">
          先随便看看，去点菜
        </Link>
      </div>
    </div>
  )
}
