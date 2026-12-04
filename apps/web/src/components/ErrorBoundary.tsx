import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

// 全局错误兜底：任何子树渲染崩溃时显示友好页面，避免整页白屏
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // 保留控制台错误，便于排查
    console.error('[ErrorBoundary] 页面渲染异常：', error, info)
  }

  handleReload = () => {
    window.location.reload()
  }

  handleHome = () => {
    window.location.hash = '#/home'
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="error-boundary">
        <div className="error-boundary-card">
          <div className="error-boundary-icon">😵</div>
          <h2>页面出了点问题</h2>
          <p>别担心，点菜数据都保存在云端。可以刷新页面试试，或回到首页。</p>
          {this.state.message && <pre className="error-boundary-msg">{this.state.message}</pre>}
          <div className="error-boundary-actions">
            <button type="button" className="btn-primary" onClick={this.handleReload}>
              刷新页面
            </button>
            <button type="button" className="btn-ghost" onClick={this.handleHome}>
              回到首页
            </button>
          </div>
        </div>
      </div>
    )
  }
}
