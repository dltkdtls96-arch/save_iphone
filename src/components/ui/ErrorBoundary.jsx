// 화면 그리다 오류가 나도 앱 전체가 하얗게 죽지 않게 막는 장치
import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(p) {
    super(p);
    this.state = { err: null };
  }
  static getDerivedStateFromError(err) {
    return { err };
  }
  componentDidCatch(err, info) {
    console.error("[ErrorBoundary]", err, info);
  }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="ui-crash">
        <div style={{ fontSize: 20, fontWeight: 800 }}>화면을 그리다 문제가 생겼어요</div>
        <div className="ui-muted" style={{ fontSize: 14, lineHeight: 1.6 }}>
          저장된 교번·변경 내용은 그대로 있어요.
          <br />
          아래 버튼을 눌러 다시 열어 주세요.
        </div>
        <button className="ui-btn primary" style={{ maxWidth: 260 }} onClick={() => location.reload()}>
          다시 열기
        </button>
        <div className="ui-muted" style={{ fontSize: 11 }}>
          {String(this.state.err?.message || this.state.err).slice(0, 140)}
        </div>
      </div>
    );
  }
}
