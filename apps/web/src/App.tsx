import { Routes, Route, Navigate } from 'react-router-dom'
import HomePage from './pages/HomePage'
import MenuPage from './pages/MenuPage'
import HistoryPage from './pages/HistoryPage'
import AdminOrdersPage from './pages/AdminOrdersPage'
import AdminDishesPage from './pages/AdminDishesPage'
import AdminCatalogPage from './pages/AdminCatalogPage'
import AuthPage from './pages/AuthPage'
import TabBar from './components/TabBar'
import { mode } from './lib/api'
import { AuthProvider } from './state/auth'

export default function App() {
  return (
    <AuthProvider>
      <div className="app-shell">
        {mode === 'demo' && (
          <div className="demo-banner">演示模式：数据保存在本浏览器，配置 Supabase 后自动切换为云端</div>
        )}
        <Routes>
          <Route path="/home" element={<HomePage />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/history" element={<HistoryPage />} />
          {/* 旧的 / 入口改为普通用户首页；/admin 统一跳订单核销页 */}
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/admin" element={<Navigate to="/admin/orders" replace />} />
          <Route path="/admin/orders" element={<AdminOrdersPage />} />
          <Route path="/admin/dishes" element={<AdminDishesPage />} />
          <Route path="/admin/catalog" element={<AdminCatalogPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
        <TabBar />
      </div>
    </AuthProvider>
  )
}
