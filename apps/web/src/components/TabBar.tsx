import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../state/auth'

export default function TabBar() {
  const { isAdmin } = useAuth()
  const location = useLocation()

  // 登录/注册页不显示底部导航
  if (location.pathname === '/login') return null

  // 管理员：订单核销 / 菜品管理 / 菜品大全；普通用户/访客：点菜 / 我的记录
  const tabs = isAdmin
    ? [
        { to: '/admin/orders', icon: '📋', label: '订单核销', end: true },
        { to: '/admin/dishes', icon: '🍽️', label: '菜品管理', end: true },
        { to: '/admin/catalog', icon: '📖', label: '菜品大全', end: true },
      ]
    : [
        { to: '/home', icon: '🏠', label: '首页', end: true },
        { to: '/menu', icon: '🍽️', label: '点菜', end: true },
        { to: '/history', icon: '📋', label: '我的记录', end: false },
      ]

  return (
    <nav className="tabbar">
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          className={({ isActive }) => `tab-item${isActive ? ' active' : ''}`}
        >
          <span className="tab-icon">{t.icon}</span>
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
