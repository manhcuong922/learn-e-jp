import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/** Bắt lỗi giao diện: hiện thông báo + nút tải lại thay vì màn hình trống. */
export default class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Lỗi giao diện', error, info.componentStack);
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    // Chuyển trang khác thì thử hiển thị lại
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="session-done">
        <h1>Có lỗi khi hiển thị trang</h1>
        <p className="muted">Có thể trình duyệt đang giữ dữ liệu cũ. Bấm tải lại để lấy bản mới nhất.</p>
        <code className="small">{this.state.error.message}</code>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          Tải lại trang
        </button>
      </div>
    );
  }
}
