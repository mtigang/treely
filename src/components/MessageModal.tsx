import type { Message } from '../api/client';

type Props = {
  message: Message | null;
  onClose: () => void;
};

function formatFaDate(iso: string) {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function MessageModal({ message, onClose }: Props) {
  if (!message) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal glass" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <span
            style={{
              width: 14,
              height: 14,
              borderRadius: '50%',
              background: message.ornament_color || '#e63946',
              boxShadow: `0 0 12px ${message.ornament_color || '#e63946'}`,
            }}
          />
          <h3 style={{ margin: 0 }}>{message.sender_name}</h3>
        </div>
        <p style={{ color: 'var(--text)', fontSize: '1rem', lineHeight: 1.8 }}>{message.message}</p>
        <p style={{ marginTop: 8 }}>{formatFaDate(message.created_at)}</p>
        <div className="modal-actions">
          <button className="btn" type="button" onClick={onClose}>
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
