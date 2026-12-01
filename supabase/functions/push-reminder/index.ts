// Called every 15 minutes by pg_cron. Sends two kinds of Web Push:
//  - golden time: cards became due (only 07:00-22:59 local), once per due batch
//  - daily streak: past the user's remind_at and nothing studied today, once per day
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'jsr:@supabase/supabase-js@2'

webpush.setVapidDetails('mailto:noreply@noidi.app', Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!)
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

interface Sub {
  endpoint: string; p256dh: string; auth: string; tz_offset: number; remind_at: string
  next_due: number | null; due_count: number; last_study_day: string | null
  last_golden_sent: number | null; last_daily_sent: string | null
}

export function plan(s: Sub, now: number): { kind: 'golden' | 'daily'; title: string; body: string; url: string } | null {
  const local = new Date(now + s.tz_offset * 60_000)
  const day = local.toISOString().slice(0, 10)
  const hhmm = local.toISOString().slice(11, 16)
  const hour = local.getUTCHours()
  if (s.next_due && s.next_due <= now && (s.last_golden_sent ?? 0) < s.next_due && hour >= 7 && hour < 23) {
    const n = Math.max(1, s.due_count)
    return { kind: 'golden', title: '⏰ Thời điểm vàng tới rồi!', body: `${n} thẻ đang chờ ôn. Ôn ngay lúc này là nhớ lâu nhất 🧠`, url: './#/learn/review' }
  }
  if (hhmm >= s.remind_at && s.last_study_day !== day && s.last_daily_sent !== day && hour < 23) {
    return { kind: 'daily', title: '🔥 Đừng để tắt lửa!', body: 'Hôm nay chưa học gì nè. Vào nói 3 câu thôi, Mướp đợi á 😼', url: './#/' }
  }
  return null
}

Deno.serve(async req => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('forbidden', { status: 403 })
  const now = Date.now()
  const { data, error } = await sb.from('push_subs').select('*')
  if (error) return new Response(error.message, { status: 500 })
  let sent = 0
  for (const s of (data ?? []) as Sub[]) {
    const p = plan(s, now)
    if (!p) continue
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: p.title, body: p.body, url: p.url, tag: p.kind }), { TTL: 3600 })
      sent++
      const day = new Date(now + s.tz_offset * 60_000).toISOString().slice(0, 10)
      await sb.from('push_subs').update(p.kind === 'golden' ? { last_golden_sent: now } : { last_daily_sent: day }).eq('endpoint', s.endpoint)
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) await sb.from('push_subs').delete().eq('endpoint', s.endpoint) // subscription gone
      else console.error(s.endpoint.slice(0, 40), e)
    }
  }
  return new Response(JSON.stringify({ sent }), { headers: { 'content-type': 'application/json' } })
})
