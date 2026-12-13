import { useState } from 'react';
import { treeConfig } from '../config/tree';

type Props = {
  open: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (name: string, message: string) => Promise<void>;
};

export function AddMessageModal({ open, loading, onClose, onSubmit }: Props) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [err, setErr] = useState('');

  if (!open) return null;

  const maxName = treeConfig.limits.maxName;
  const maxMsg = treeConfig.limits.maxMessage;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const n = name.trim();
    const m = message.trim();
    if (!n || !m) {
      setErr('نام و پیام را کامل کنید.');
      return;
    }
    if (n.length > maxName || m.length > maxMsg) {
      setErr('طول ورودی بیش از حد مجاز است.');
      return;
    }
    try {
      await onSubmit(n, m);
      setName('');
      setMessage('');
    } catch (ex: any) {
      setErr(ex?.message || 'ارسال ناموفق بود.');
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal glass" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3>افزودن پیام به درخت</h3>
        <p>پیام شما به‌صورت یک زیور روی درخت نمایش داده می‌شود.</p>
        <div className="field">
          <label htmlFor="sender">نام شما</label>
          <input
            id="sender"
            value={name}
            maxLength={maxName}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثلاً سارا"
            autoFocus
          />
          <div className="counter">{name.length}/{maxName}</div>
        </div>
        <div className="field">
          <label htmlFor="msg">پیام</label>
          <textarea
            id="msg"
            rows={4}
            value={message}
            maxLength={maxMsg}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="پیام گرم زمستانی خود را بنویسید..."
          />
          <div className="counter">{message.length}/{maxMsg}</div>
        </div>
        {err ? <p style={{ color: 'var(--danger)' }}>{err}</p> : null}
        <div className="modal-actions">
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'در حال ارسال...' : 'ارسال پیام'}
          </button>
          <button className="btn" type="button" onClick={onClose} disabled={loading}>
            انصراف
          </button>
        </div>
      </form>
    </div>
  );
}
