import { getSupabaseClient } from './supabase'

const VAPID_PUBLIC_KEY =
  import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim() ?? ''

export type PushSupportState =
  | 'unsupported'
  | 'missing_vapid'
  | 'denied'
  | 'default'
  | 'granted'
  | 'subscribed'

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export function isVapidConfigured(): boolean {
  return Boolean(VAPID_PUBLIC_KEY)
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const outputArray = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

async function getSwReady(
  timeoutMs = 3000,
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null
  }
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) =>
        window.setTimeout(() => resolve(null), timeoutMs),
      ),
    ])
  } catch {
    return null
  }
}

export async function requestNotificationPermissionSoft(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  if (Notification.permission !== 'default') {
    return Notification.permission
  }
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

export async function getPushStatus(): Promise<PushSupportState> {
  if (!isPushSupported()) return 'unsupported'
  if (!isVapidConfigured()) return 'missing_vapid'

  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission === 'default') return 'default'

  try {
    const reg = await getSwReady(2500)
    if (!reg) return 'granted'
    const sub = await reg.pushManager.getSubscription()
    return sub ? 'subscribed' : 'granted'
  } catch {
    return 'granted'
  }
}

export async function subscribeToPush(userId: string): Promise<void> {
  if (!isPushSupported()) {
    throw new Error('Web Push notifications are not supported on this browser.')
  }
  if (!isVapidConfigured()) {
    throw new Error(
      'VITE_VAPID_PUBLIC_KEY is not configured in environment variables.',
    )
  }

  const supabase = getSupabaseClient()
  if (!supabase) {
    throw new Error('Sign in with Supabase to enable push notifications.')
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error(
      'Notification permission was denied. Enable it in browser site settings.',
    )
  }

  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    })
  }

  const json = sub.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth
  if (!json.endpoint || !p256dh || !auth) {
    throw new Error('Browser returned an incomplete push subscription.')
  }

  const now = Date.now()
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      id: crypto.randomUUID(),
      user_id: userId,
      endpoint: json.endpoint,
      p256dh,
      auth,
      user_agent: navigator.userAgent.slice(0, 200),
      created_at: now,
      updated_at: now,
    },
    { onConflict: 'endpoint' },
  )

  if (error) {
    throw new Error(error.message)
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  if (!isPushSupported()) return
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return

  const endpoint = sub.endpoint
  await sub.unsubscribe()

  const supabase = getSupabaseClient()
  if (supabase) {
    await supabase
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', endpoint)
  }
}

export async function sendTestLocalNotification(): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    throw new Error('Notifications are not supported on this browser.')
  }
  if (Notification.permission !== 'granted') {
    const perm = await Notification.requestPermission()
    if (perm !== 'granted') {
      throw new Error('Notification permission denied.')
    }
  }
  const reg = await getSwReady(2500)
  if (reg) {
    await reg.showNotification('Wisdom Reminder Test', {
      body: 'Notifications are working! Due schedule reminders will appear like this.',
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'wisdom-test-notification',
      data: { url: '/?module=schedule' },
    })
    return
  }
  new Notification('Wisdom Reminder Test', {
    body: 'Notifications are working! Due schedule reminders will appear like this.',
    icon: '/pwa-192x192.png',
    tag: 'wisdom-test-notification',
  })
}
