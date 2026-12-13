import { treeConfig } from '../config/tree';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export type Message = {
  id: string;
  tree_id: string;
  sender_name: string;
  message: string;
  ornament_color?: string;
  ornament_shape?: string;
  created_at: string;
  status?: string;
};

export type TreeConfigResponse = {
  tree: {
    id: string;
    owner_name: string;
    title: string;
    description: string;
    welcome_message: string;
    theme: string;
  };
  messageCount: number;
  ornamentCount: number;
  limits: { maxName: number; maxMessage: number };
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_URL) {
    throw new Error('آدرس API تنظیم نشده است (VITE_API_URL).');
  }
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data && (data.message || data.error)) || `خطای شبکه (${res.status})`;
    throw new Error(String(msg));
  }
  return data as T;
}

export async function fetchConfig(): Promise<TreeConfigResponse> {
  return request(`/api/config?tree_id=${encodeURIComponent(treeConfig.treeId)}`);
}

export async function fetchMessages(limit = 80, offset = 0): Promise<{ messages: Message[]; total: number }> {
  return request(
    `/api/messages?tree_id=${encodeURIComponent(treeConfig.treeId)}&limit=${limit}&offset=${offset}`
  );
}

export async function postMessage(sender_name: string, message: string): Promise<Message> {
  const data = await request<{ message: Message }>('/api/messages', {
    method: 'POST',
    body: JSON.stringify({
      tree_id: treeConfig.treeId,
      sender_name,
      message,
    }),
  });
  return data.message;
}

export async function healthCheck(): Promise<boolean> {
  try {
    const data = await request<{ ok: boolean }>('/api/health');
    return !!data.ok;
  } catch {
    return false;
  }
}
