import React from 'react';

interface AdminReasonConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: React.ReactNode;
  reasonLabel: string;
  reasonPlaceholder: string;
  reason: string;
  onReasonChange: (value: string) => void;
  confirmLabel: string;
  confirmIcon?: React.ReactNode;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const AdminReasonConfirmModal: React.FC<AdminReasonConfirmModalProps> = ({
  isOpen,
  title,
  description,
  reasonLabel,
  reasonPlaceholder,
  reason,
  onReasonChange,
  confirmLabel,
  confirmIcon,
  isSubmitting,
  onCancel,
  onConfirm,
}) => {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1200,
        padding: '20px',
      }}
      onClick={() => !isSubmitting && onCancel()}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          background: '#ffffff',
          borderRadius: '16px',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
          {title}
        </h3>
        <div style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
          {description}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>
            {reasonLabel}
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder={reasonPlaceholder}
            style={{
              width: '100%',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              padding: '9px 12px',
              fontSize: '13.5px',
              fontFamily: 'inherit',
            }}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            style={{
              padding: '9px 16px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontSize: '13.5px',
              fontWeight: 600,
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
            }}
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 16px',
              borderRadius: '9px',
              border: 'none',
              background: '#dc2626',
              color: '#ffffff',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
            }}
          >
            {confirmIcon}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
