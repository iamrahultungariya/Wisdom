// Supabase Edge Function: send-due-reminders
// Deploy with: supabase functions deploy send-due-reminders
// Required secrets:
//   VAPID_PUBLIC_KEY
//   VAPID_PRIVATE_KEY
//   VAPID_SUBJECT (e.g. mailto:you@example.com)
// Triggered every 1 minute via pg_cron (see supabase/schema_v0.8.sql).

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'
import webpush from 'npm:web-push@3.6.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
}

interface DueBlock {
  id: string
  user_id: string
  title: string
  date: string
  start_time: string
  reminder_at: number | null
  reminder_minutes_before: number | null
}

interface PushSubRow {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY')
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')
    const vapidSubject =
      Deno.env.get('VAPID_SUBJECT') ?? 'mailto:reminders@wisdom.app'

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Missing Supabase server credentials' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    if (!vapidPublicKey || !vapidPrivateKey) {
      return new Response(
        JSON.stringify({
          error: 'Missing VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY secrets',
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      )
    }

    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey)

    const supabase = createClient(supabaseUrl, serviceRoleKey)
    const nowMs = Date.now()

    const { data: dueBlocks, error: dueErr } = await supabase
      .from('schedule_blocks')
      .select(
        'id, user_id, title, date, start_time, reminder_at, reminder_minutes_before',
      )
      .lte('reminder_at', nowMs)
      .eq('reminder_sent', false)
      .eq('completed', false)
      .is('deleted_at', null)
      .limit(100)

    if (dueErr) {
      throw new Error(dueErr.message)
    }

    const blocks = (dueBlocks ?? []) as DueBlock[]
    if (blocks.length === 0) {
      return new Response(
        JSON.stringify({ processed: 0, notificationsSent: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const userIds = Array.from(new Set(blocks.map((b) => b.user_id)))
    const { data: subsData, error: subsErr } = await supabase
      .from('push_subscriptions')
      .select('id, user_id, endpoint, p256dh, auth')
      .in('user_id', userIds)

    if (subsErr) {
      throw new Error(subsErr.message)
    }

    const subsByUser = new Map<string, PushSubRow[]>()
    for (const sub of (subsData ?? []) as PushSubRow[]) {
      const list = subsByUser.get(sub.user_id) ?? []
      list.push(sub)
      subsByUser.set(sub.user_id, list)
    }

    let notificationsSent = 0
    const expiredSubIds: string[] = []
    const processedBlockIds: string[] = []

    for (const block of blocks) {
      const userSubs = subsByUser.get(block.user_id) ?? []
      const leadText =
        block.reminder_minutes_before && block.reminder_minutes_before > 0
          ? `Starts in ${block.reminder_minutes_before} min (${block.start_time})`
          : `Starting now (${block.start_time})`

      const payload = JSON.stringify({
        title: block.title,
        body: leadText,
        url: '/?module=schedule',
        tag: `wisdom-reminder-${block.id}`,
      })

      let blockSent = 0
      let transientErrors = 0

      for (const sub of userSubs) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload,
          )
          notificationsSent += 1
          blockSent += 1
        } catch (err) {
          const statusCode = (err as { statusCode?: number }).statusCode
          if (statusCode === 404 || statusCode === 410) {
            expiredSubIds.push(sub.id)
          } else {
            transientErrors += 1
          }
        }
      }

      const isStale =
        block.reminder_at != null && nowMs - block.reminder_at > 86_400_000
      if (blockSent > 0 || transientErrors === 0 || isStale) {
        processedBlockIds.push(block.id)
      }
    }

    if (expiredSubIds.length > 0) {
      await supabase.from('push_subscriptions').delete().in('id', expiredSubIds)
    }

    if (processedBlockIds.length > 0) {
      await supabase
        .from('schedule_blocks')
        .update({ reminder_sent: true, updated_at: nowMs })
        .in('id', processedBlockIds)
    }

    return new Response(
      JSON.stringify({
        processed: processedBlockIds.length,
        notificationsSent,
        expiredRemoved: expiredSubIds.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Unexpected error',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    )
  }
})
