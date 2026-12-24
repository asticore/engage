/**
 * The one Automate list (63k): everything the site does by itself, of every kind, as sentence cards with on or off,
 * last run, runs this week and failures. Each kind is a SOURCE below. To add a kind, add one source: it reads its own
 * existing storage (no new tables) and can switch one item on or off. Server only.
 *
 * Automations made under Settings > Automations are not a source here: their cards have their own buttons, and only
 * their run numbers come from `flowStats`.
 */

import { WORKFLOWS_SLUG } from '@/features/approval/workflows'
import { listFeeds } from '@/features/ecommerce/server/feedRecords'
import { canDisableJob, listDisabledJobs, setJobEnabled } from '@/features/cron/jobState'
import { CRON_JOBS } from '@/features/cron/registry'
import { eventByKey } from '@/features/emailAutomations/model'
import { readAutomations as readEmails, saveAutomation as saveEmail } from '@/features/emailAutomations/store'
import { listRules } from '@/features/notifications/store'
import { NOTIFICATION_TRIGGERS } from '@/features/notifications/triggers'

export type RunStats = { lastRun: string | null; runsThisWeek: number; failures: number }
export type ListItem = {
  /** "<kind>:<id>" */
  key: string
  kind: string
  name: string
  sentence: string
  enabled: boolean
  canToggle: boolean
  /** Null when this kind keeps no run history. */
  stats: RunStats | null
  /** Admin path without the admin root. */
  editPath: string
}

type Stmt = { bind: (...args: unknown[]) => { all: <T>() => Promise<{ results: T[] }>; run: () => Promise<unknown> } }
export type ListDeps = {
  d1: { prepare: (sql: string) => Stmt }
  engine: { find: (args: Record<string, unknown>) => Promise<{ docs: Array<Record<string, unknown>> }>; update: (args: Record<string, unknown>) => Promise<unknown> }
  user: unknown
  now: Date
}

type Source = {
  kind: string
  label: string
  load: (deps: ListDeps) => Promise<Array<Omit<ListItem, 'key' | 'kind'> & { id: string }>>
  setEnabled: (deps: ListDeps, id: string, enabled: boolean) => Promise<void>
}

const rows = async (deps: ListDeps, sql: string, ...args: unknown[]): Promise<Array<Record<string, unknown>>> => (await deps.d1.prepare(sql).bind(...args).all<Record<string, unknown>>()).results
const exec = async (deps: ListDeps, sql: string, ...args: unknown[]): Promise<void> => {
  await deps.d1.prepare(sql).bind(...args).run()
}
const weekAgo = (now: Date): string => new Date(now.getTime() - 7 * 86_400_000).toISOString()
const lower = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1)
const NONE: RunStats = { lastRun: null, runsThisWeek: 0, failures: 0 }

/** Run numbers from a log table, grouped by one column. `failed` is the SQL test for a failed row. */
async function statsBy(deps: ListDeps, table: string, column: string, at: string, failed: string): Promise<Map<string, RunStats>> {
  const since = weekAgo(deps.now)
  const found = await rows(deps, `SELECT ${column} AS k, MAX(${at}) AS last, SUM(${at} >= ?1) AS week, SUM(${at} >= ?1 AND (${failed})) AS bad FROM ${table} GROUP BY ${column}`, since).catch((): Array<Record<string, unknown>> => [])
  return new Map(found.map((r) => [String(r.k), { lastRun: r.last ? String(r.last) : null, runsThisWeek: Number(r.week ?? 0), failures: Number(r.bad ?? 0) }]))
}

/** Run numbers for the automations made under Settings > Automations, by automation id. */
export const flowStats = (deps: ListDeps): Promise<Map<string, RunStats>> => statsBy(deps, 'eg_automation_runs', 'automation_id', 'started_at', "status = 'failed'")

export const SOURCES: Source[] = [
  {
    kind: 'notification',
    label: 'Notification',
    load: async (deps) =>
      (await listRules(deps.d1)).map((r) => {
        const trigger = NOTIFICATION_TRIGGERS.find((t) => t.key === r.event)
        const to = r.channel === 'push' ? 'send a push notification' : `email ${r.recipient === 'custom' ? r.customTo : `the ${r.recipient}`}`
        return { id: String(r.id), name: r.name, sentence: `When ${lower(trigger?.label ?? r.event)}: ${to}.`, enabled: r.enabled, canToggle: true, stats: null as RunStats | null, editPath: '/notifications' }
      }),
    setEnabled: (deps, id, on) => exec(deps, 'UPDATE eg_notification_rules SET enabled = ?1, updated_at = ?2 WHERE id = ?3', on ? 1 : 0, deps.now.toISOString(), Number(id)),
  },
  {
    kind: 'email',
    label: 'Email automation',
    load: async () =>
      (await readEmails()).map((e) => {
        const when = e.offset.direction === 'at' ? '' : `${e.offset.amount} ${e.offset.unit} ${e.offset.direction} `
        const event = lower(eventByKey(e.event)?.label ?? e.event)
        return { id: e.id, name: e.name, sentence: `${when ? `${when}${event}` : `When ${event}`}: send ${e.channel === 'sms' ? 'a text message' : 'an email'}.`, enabled: e.enabled, canToggle: true, stats: null as RunStats | null, editPath: '/email-templates' }
      }),
    setEnabled: async (_deps, id, on) => {
      const item = (await readEmails()).find((e) => e.id === id)
      if (item) await saveEmail({ ...item, enabled: on })
    },
  },
  {
    kind: 'webhook',
    label: 'Webhook (out)',
    load: async (deps) => {
      const stats = await statsBy(deps, 'eg_webhook_deliveries', 'webhook_id', 'created_at', "status = 'failed'")
      return (await rows(deps, 'SELECT id, name, url, enabled FROM eg_webhooks ORDER BY id')).map((r) => {
        let host = String(r.url ?? '')
        try {
          host = new URL(host).host
        } catch {
          // Show the address as saved.
        }
        return { id: String(r.id), name: String(r.name ?? ''), sentence: `When something changes on the site: tell ${host}.`, enabled: Number(r.enabled) === 1, canToggle: true, stats: stats.get(String(r.id)) ?? NONE, editPath: '/webhooks' }
      })
    },
    setEnabled: (deps, id, on) => exec(deps, 'UPDATE eg_webhooks SET enabled = ?1, updated_at = ?2 WHERE id = ?3', on ? 1 : 0, deps.now.toISOString(), Number(id)),
  },
  {
    kind: 'inbound',
    label: 'Webhook (in)',
    load: async (deps) => {
      const stats = await statsBy(deps, 'eg_webhook_inbound_log', 'endpoint_id', 'created_at', '0')
      return (await rows(deps, 'SELECT id, name, enabled FROM eg_webhook_inbound ORDER BY id')).map((r) => ({
        id: String(r.id),
        name: String(r.name ?? ''),
        sentence: 'When another system calls this address: act on what it sends.',
        enabled: Number(r.enabled) === 1,
        canToggle: true,
        stats: stats.get(String(r.id)) ?? NONE,
        editPath: '/webhooks',
      }))
    },
    setEnabled: (deps, id, on) => exec(deps, 'UPDATE eg_webhook_inbound SET enabled = ?1, updated_at = ?2 WHERE id = ?3', on ? 1 : 0, deps.now.toISOString(), Number(id)),
  },
  {
    kind: 'approval',
    label: 'Approval flow',
    load: async (deps) =>
      (await deps.engine.find({ collection: WORKFLOWS_SLUG, limit: 100, depth: 0, overrideAccess: true })).docs.map((f) => ({
        id: String(f.id),
        name: String(f.name ?? ''),
        sentence: `When something in ${String(f.collection)} is submitted: ask for approval.`,
        enabled: f.active === true,
        canToggle: true,
        stats: null as RunStats | null,
        editPath: '/security/approval-flows',
      })),
    setEnabled: async (deps, id, on) => {
      await deps.engine.update({ collection: WORKFLOWS_SLUG, id: Number(id), data: { active: on }, user: deps.user })
    },
  },
  {
    kind: 'report',
    label: 'Client report',
    load: async (deps) =>
      (await rows(deps, 'SELECT id, name, cadence, revoked, last_sent_at FROM eg_client_reports ORDER BY id')).map((r) => {
        const cadence = r.cadence === 'weekly' || r.cadence === 'monthly' ? r.cadence : 'none'
        const revoked = Number(r.revoked) === 1
        const lastRun = r.last_sent_at ? String(r.last_sent_at) : null
        return {
          id: String(r.id),
          name: String(r.name ?? ''),
          sentence: cadence === 'none' ? 'Email the client report on a timer (off; turning it on sends monthly).' : `Every ${cadence === 'weekly' ? 'week' : 'month'}: email the client report.`,
          enabled: cadence !== 'none' && !revoked,
          canToggle: !revoked,
          stats: { lastRun, runsThisWeek: lastRun && lastRun >= weekAgo(deps.now) ? 1 : 0, failures: 0 },
          editPath: '/client-reports',
        }
      }),
    setEnabled: (deps, id, on) => exec(deps, 'UPDATE eg_client_reports SET cadence = ?1, updated_at = ?2 WHERE id = ?3', on ? 'monthly' : 'none', deps.now.toISOString(), Number(id)),
  },
  {
    kind: 'feed',
    label: 'Product feed',
    load: async (deps) =>
      (await listFeeds(deps.d1)).map((f) => ({ id: String(f.id), name: f.name, sentence: `Keep a ${f.channel} product feed up to date.`, enabled: f.enabled, canToggle: true, stats: null as RunStats | null, editPath: '/product-feeds' })),
    setEnabled: (deps, id, on) => exec(deps, 'UPDATE eg_product_feeds SET enabled = ?1, updated_at = ?2 WHERE id = ?3', on ? 1 : 0, deps.now.toISOString(), Number(id)),
  },
  {
    kind: 'job',
    label: 'Scheduled task',
    load: async (deps) => {
      const stats = await statsBy(deps, 'eg_cron_runs', 'job', 'started_at', 'ok = 0')
      const off = await listDisabledJobs(deps.d1 as unknown as D1Database)
      return CRON_JOBS.filter((j) => j.source === 'cron').map((j) => ({
        id: j.name,
        name: j.label,
        sentence: `${j.schedule === 'hourly' ? 'Every hour' : 'Every 5 minutes'}: ${lower(j.description)}`,
        enabled: !off.has(j.name),
        canToggle: canDisableJob(j.name),
        stats: stats.get(j.name) ?? NONE,
        editPath: '/scheduled-tasks',
      }))
    },
    setEnabled: (deps, id, on) => setJobEnabled(deps.d1 as unknown as D1Database, id, on, deps.now.toISOString()),
  },
]

/** Every item of every source. A source that cannot be read (feature never switched on) adds nothing. */
export async function listItems(deps: ListDeps): Promise<ListItem[]> {
  const lists = await Promise.all(
    SOURCES.map(async (source) => {
      try {
        return (await source.load(deps)).map(({ id, ...item }) => ({ ...item, key: `${source.kind}:${id}`, kind: source.label }))
      } catch {
        return []
      }
    }),
  )
  return lists.flat()
}

/** Switches one item. False when the key names nothing that can be switched. */
export async function setItemEnabled(deps: ListDeps, key: string, enabled: boolean): Promise<boolean> {
  const at = key.indexOf(':')
  const source = SOURCES.find((s) => s.kind === key.slice(0, at))
  const id = key.slice(at + 1)
  if (!source) return false
  const item = (await source.load(deps)).find((i) => i.id === id)
  if (!item?.canToggle) return false
  await source.setEnabled(deps, id, enabled)
  return true
}
