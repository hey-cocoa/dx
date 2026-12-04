import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import type { AuthUser } from '../types'

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  isAdmin: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

// 全局登录状态：启动恢复会话、监听登录变化、登录/注册/退出同步给导航和各页面
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    let alive = true

    api
      .getCurrentUser()
      .then((u) => {
        if (!alive) return
        setUser(u)
        setLoading(false)
        if (u) {
          api
            .isAdmin()
            .then((a) => alive && setIsAdmin(a))
            .catch(() => {})
        }
      })
      .catch(() => alive && setLoading(false))

    const unsub = api.onAuthStateChange((u) => {
      setUser(u)
      if (u) {
        api
          .isAdmin()
          .then((a) => setIsAdmin(a))
          .catch(() => setIsAdmin(false))
      } else {
        setIsAdmin(false)
      }
    })

    return () => {
      alive = false
      unsub()
    }
  }, [])

  const login = async (username: string, password: string) => {
    const u = await api.login(username, password)
    setUser(u)
    setIsAdmin(await api.isAdmin().catch(() => false))
  }

  const register = async (username: string, password: string) => {
    const u = await api.register(username, password)
    setUser(u)
    setIsAdmin(await api.isAdmin().catch(() => false))
  }

  const logout = async () => {
    await api.logout()
    setUser(null)
    setIsAdmin(false)
  }

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}
