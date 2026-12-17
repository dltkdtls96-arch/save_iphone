// 아래에서 올라오는 창 — 머리/본문(스크롤)/바닥(고정 버튼) 3단
//  · 바닥 버튼은 어떤 폰 크기에서도 항상 보임
//  · 손잡이를 아래로 끌거나 바깥을 누르면 닫힘
import React from "react";
import { createPortal } from "react-dom";

export default function BottomSheet({ open, onClose, head, foot, children, tall = false, label }) {
  const ref = React.useRef(null);
  const drag = React.useRef({ y: 0, on: false, dy: 0 });
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open) return null;
  const start = (e) => {
    drag.current = { y: e.touches[0].clientY, on: true, dy: 0 };
  };
  const move = (e) => {
    if (!drag.current.on || !ref.current) return;
    const dy = Math.max(0, e.touches[0].clientY - drag.current.y);
    drag.current.dy = dy;
    ref.current.style.transition = "none";
    ref.current.style.transform = `translateY(${dy}px)`;
  };
  const end = () => {
    if (!ref.current) return;
    const dy = drag.current.dy;
    drag.current.on = false;
    ref.current.style.transition = "transform .2s ease-out";
    if (dy > 90) {
      ref.current.style.transform = "translateY(100%)";
      setTimeout(() => onClose?.(), 180);
    } else ref.current.style.transform = "";
  };
  return createPortal(
    <>
      <div className="ui-backdrop" onClick={onClose} />
      <div ref={ref} className={"ui-sheet" + (tall ? " tall" : "")} role="dialog" aria-modal="true" aria-label={label}>
        <div onTouchStart={start} onTouchMove={move} onTouchEnd={end} style={{ flex: "none" }}>
          <div className="ui-grab" />
          {head && <div className="ui-sheet-head">{head}</div>}
        </div>
        <div className="ui-sheet-body">{children}</div>
        {foot && <div className="ui-sheet-foot">{foot}</div>}
      </div>
    </>,
    document.body
  );
}
