import { treeConfig, type TreeMessage } from './config/tree'

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_URL) throw new Error('آدرس API تنظیم نشده است')
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error((data && (data as { error?: string }).error) || `خطای سرور (${res.status})`)
  }
  return data as T
}

export async function fetchMessages(page = 1, limit = 50) {
  const safeLimit = Math.min(50, Math.max(1, limit))
  return request<{
    messages: TreeMessage[]
    total: number
    page: number
    limit: number
  }>(`/api/messages?tree_id=${encodeURIComponent(treeConfig.treeId)}&page=${page}&limit=${safeLimit}`)
}

export async function createMessage(sender_name: string, message: string) {
  return request<{ message: TreeMessage }>('/api/messages', {
    method: 'POST',
    body: JSON.stringify({
      tree_id: treeConfig.treeId,
      sender_name,
      message,
    }),
  })
}
