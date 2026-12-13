export const treeConfig = {
  treeId: 'main',
  ownerName: 'امیر',
  treeTitle: 'درخت زمستانی من',
  description: 'اینجا می‌تونی یه پیام گرم بذاری و بخشی از درخت من باشی.',
  welcomeMessage: 'به TREELY خوش اومدی — پیام‌ات را روی درخت آویزون کن.',
  theme: {
    background: '#0a1628',
    accent: '#d4a017',
    foliage: '#1f6b3a',
    ornamentColors: ['#e74c3c', '#f1c40f', '#3498db', '#9b59b6', '#e67e22', '#1abc9c'],
  },
  limits: {
    senderMax: 40,
    messageMax: 280,
  },
}

export type TreeMessage = {
  id: string
  tree_id: string
  sender_name: string
  message: string
  created_at: string
  status: string
  ornament_color?: string
  ornament_shape?: string
}
