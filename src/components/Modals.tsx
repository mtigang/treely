import { treeConfig, type TreeMessage } from '../config/tree'

export function MessageModal({
  message,
  onClose,
}: {
  message: TreeMessage
  onClose: () => void
}) {
  const date = new Date(message.created_at)
  const dateStr = isNaN(date.getTime())
    ? message.created_at
    : new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal glass" onClick={(e) => e.stopPropagation()}>
        <h3>پیام از {message.sender_name}</h3>
        <p style={{ color: 'var(--text)' }}>{message.message}</p>
        <p>{dateStr}</p>
        <div className="row-actions">
          <button className="ghost-btn" onClick={onClose}>بستن</button>
        </div>
      </div>
    </div>
  )
}

export function AddMessageModal({
  open,
  loading,
  onClose,
  onSubmit,
}: {
  open: boolean
  loading: boolean
  onClose: () => void
  onSubmit: (sender: string, message: string) => void
}) {
  if (!open) return null
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form
        className="modal glass"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          onSubmit(String(fd.get('sender') || '').trim(), String(fd.get('message') || '').trim())
        }}
      >
        <h3>افزودن پیام به درخت</h3>
        <p>پیامت به‌صورت یک زیور روی درخت نمایش داده می‌شود.</p>
        <div className="field">
          <label htmlFor="sender">نام فرستنده</label>
          <input id="sender" name="sender" maxLength={treeConfig.limits.senderMax} required placeholder="مثلاً سارا" />
        </div>
        <div className="field">
          <label htmlFor="message">متن پیام</label>
          <textarea id="message" name="message" rows={4} maxLength={treeConfig.limits.messageMax} required placeholder="پیام گرم خودت را بنویس..." />
        </div>
        <div className="row-actions">
          <button type="button" className="ghost-btn" onClick={onClose} disabled={loading}>انصراف</button>
          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? 'در حال ارسال...' : 'ثبت پیام'}
          </button>
        </div>
      </form>
    </div>
  )
}
