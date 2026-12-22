import React, { useEffect } from "react";
import { Icons } from "./Icons.jsx";

const DEPT_GRADIENTS = {
  ENG: "linear-gradient(135deg, #4f46e5, #7c3aed)",
  PRD: "linear-gradient(135deg, #0ea5e9, #2563eb)",
  HR: "linear-gradient(135deg, #ec4899, #f43f5e)",
  FIN: "linear-gradient(135deg, #10b981, #059669)",
  MKT: "linear-gradient(135deg, #f59e0b, #ea580c)",
  OPS: "linear-gradient(135deg, #64748b, #334155)",
};

export function Avatar({ initials, deptCode, size = "md" }) {
  const bg = DEPT_GRADIENTS[deptCode] || "linear-gradient(135deg, #4f46e5, #6366f1)";
  return (
    <div className={`avatar avatar-${size}`} style={{ background: bg }}>
      {initials || "EM"}
    </div>
  );
}

export function StatusBadge({ value }) {
  const key = (value || "").toLowerCase().replace(/\s+/g, "-");
  return <span className={`badge badge-${key}`}>{value}</span>;
}

export function DeptBadge({ code, name }) {
  return <span className="badge-dept">{name || code}</span>;
}

export function Modal({ open, title, subtitle, size = "md", onClose, children, footer }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal-card modal-${size}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <Icons.x size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ open, title, message, confirmLabel = "Delete", danger = true, onCancel, onConfirm, busy }) {
  return (
    <Modal
      open={open}
      size="sm"
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Processing..." : confirmLabel}
          </button>
        </>
      }
    >
      <p className="confirm-text">{message}</p>
    </Modal>
  );
}

export function ToastStack({ toasts, onDismiss }) {
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span className="toast-dot" />
          <span className="toast-msg">{t.message}</span>
          <button type="button" className="toast-close" onClick={() => onDismiss(t.id)} aria-label="Close">
            <Icons.x size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function LoadingState({ label = "Loading data..." }) {
  return (
    <div className="loading-box">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{Icon ? <Icon size={26} /> : <Icons.search size={26} />}</div>
      <h4>{title}</h4>
      <p>{description}</p>
      {action}
    </div>
  );
}
