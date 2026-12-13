import { useCallback, useEffect, useRef, useState } from 'react'
import { Maximize2, MessageCirclePlus, Music2, Music4, Share2, Trees } from 'lucide-react'
import { treeConfig, type TreeMessage } from './config/tree'
import { createMessage, fetchMessages } from './api'
import { Snowfall } from './components/Snowfall'
import { Tree2D } from './components/Tree2D'
import { Tree3D } from './components/Tree3D'
import { AddMessageModal, MessageModal } from './components/Modals'

const TREE_MUSIC_URL = 'https://raw.githubusercontent.com/mtigang/treely/main/Last%20Christmas%20%20%20Wham%21.m4a'

export default function App() {
  const [messages, setMessages] = useState<TreeMessage[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState<'3d' | '2d'>('3d')
  const [webglOk, setWebglOk] = useState(true)
  const [musicOn, setMusicOn] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [selected, setSelected] = useState<TreeMessage | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text })
    setTimeout(() => setToast(null), 3200)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchMessages(1, 120)
      setMessages(data.messages || [])
      setTotal(data.total || (data.messages || []).length)
    } catch (e) {
      showToast('err', e instanceof Error ? e.message : 'خطا در دریافت پیام‌ها')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const audio = new Audio(TREE_MUSIC_URL)
    audio.preload = 'auto'
    audio.loop = true
    audio.volume = 0.55
    audioRef.current = audio

    const startAtTree = () => {
      audio.currentTime = 18
      audio.play().then(() => setMusicOn(true)).catch(() => setMusicOn(false))
    }
    audio.addEventListener('loadedmetadata', startAtTree, { once: true })
    return () => {
      audio.pause()
      audio.removeEventListener('loadedmetadata', startAtTree)
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (musicOn) {
      if (audio.currentTime < 18) audio.currentTime = 18
      audio.play().catch(() => setMusicOn(false))
    } else {
      audio.pause()
    }
  }, [musicOn])

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas')
      const ok = !!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
      setWebglOk(ok)
      if (!ok) setMode('2d')
    } catch {
      setWebglOk(false)
      setMode('2d')
    }
  }, [])

  const onSubmit = async (sender: string, message: string) => {
    if (!sender.trim() || !message.trim()) {
      showToast('err', 'نام و پیام الزامی است')
      return
    }
    setSubmitting(true)
    try {
      const res = await createMessage(sender, message)
      setMessages((prev) => [res.message, ...prev])
      setTotal((t) => t + 1)
      setAddOpen(false)
      showToast('ok', 'پیام با موفقیت روی درخت نشست')
    } catch (e) {
      showToast('err', e instanceof Error ? e.message : 'ارسال ناموفق بود')
    } finally {
      setSubmitting(false)
    }
  }

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: treeConfig.treeTitle, text: treeConfig.description, url })
      } else {
        await navigator.clipboard.writeText(url)
        showToast('ok', 'لینک کپی شد')
      }
    } catch {
      try {
        await navigator.clipboard.writeText(url)
        showToast('ok', 'لینک کپی شد')
      } catch {
        showToast('err', 'اشتراک‌گذاری ممکن نشد')
      }
    }
  }

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    } catch {
      showToast('err', 'تمام‌صفحه پشتیبانی نمی‌شود')
    }
  }

  return (
    <div className="app">
      <Snowfall count={40} />
      <header className="header glass" style={{ margin: 12 }}>
        <div className="brand">
          <strong>TREELY</strong>
          <span>
            {treeConfig.ownerName} — {treeConfig.treeTitle}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="icon-btn" onClick={() => setMusicOn((v) => !v)} title={musicOn ? "توقف موسیقی" : "پخش موسیقی"}>
            {musicOn ? <Music2 size={18} /> : <Music4 size={18} />}
          </button>
          <button className="icon-btn" onClick={share} title="اشتراک">
            <Share2 size={18} />
          </button>
          <button className="icon-btn" onClick={toggleFullscreen} title="تمام‌صفحه">
            <Maximize2 size={18} />
          </button>
          <button className="primary-btn" onClick={() => setAddOpen(true)}>
            <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <MessageCirclePlus size={18} /> پیام بگذار
            </span>
          </button>
        </div>
      </header>

      <main className="main">
        <aside className="side glass" style={{ padding: 16 }}>
          <h1 style={{ margin: '0 0 8px', fontSize: '1.35rem' }}>{treeConfig.treeTitle}</h1>
          <p className="desc">{treeConfig.description}</p>
          <p className="desc">{treeConfig.welcomeMessage}</p>
          <div className="stats">
            <div className="stat">
              <b>{total}</b>
              <span>پیام</span>
            </div>
            <div className="stat">
              <b>{messages.length}</b>
              <span>زیور قابل‌نمایش</span>
            </div>
          </div>
          <button
            className="ghost-btn"
            style={{ width: '100%' }}
            onClick={() => setMode((m) => (m === '3d' ? '2d' : '3d'))}
          >
            <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
              <Trees size={16} />
              حالت فعلی: {mode === '3d' ? 'سه‌بعدی' : 'دوبعدی'}
            </span>
          </button>
          {!webglOk && (
            <p className="desc" style={{ marginTop: 10 }}>
              WebGL در دسترس نیست؛ حالت دوبعدی فعال است.
            </p>
          )}
        </aside>

        <section className="stage glass">
          {loading && <div className="loading">در حال بارگذاری درخت...</div>}
          {mode === '3d' && webglOk ? (
            <Tree3D messages={messages} onSelect={setSelected} />
          ) : (
            <Tree2D messages={messages} onSelect={setSelected} />
          )}
          <div className="toolbar">
            <button className="ghost-btn" onClick={load}>
              بازنشانی پیام‌ها
            </button>
          </div>
        </section>
      </main>

      <footer className="footer" style={{ opacity: 0.8 }}>
        <span>TREELY — درخت مجازی شخصی</span>
        <span>زمستان ۱۴۰۴</span>
      </footer>

      {selected && <MessageModal message={selected} onClose={() => setSelected(null)} />}
      <AddMessageModal open={addOpen} loading={submitting} onClose={() => setAddOpen(false)} onSubmit={onSubmit} />
      {toast && <div className={`toast ${toast.type}`}>{toast.text}</div>}
    </div>
  )
}
