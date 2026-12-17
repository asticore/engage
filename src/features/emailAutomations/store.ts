import { rawD1 } from '@/features/ecommerce/server/db'

import { AUTOMATIONS_KEY, MAX_AUTOMATIONS, parseAutomationList, type Automation } from './model'

/** One row in `eg_kv` (no table of its own): the list is small and only read by admins and the sender. Server only. */
export async function readAutomations(): Promise<Automation[]> {
  try {
    const d1 = await rawD1()
    const row = await d1.prepare('SELECT `data` FROM `eg_kv` WHERE `key` = ?').bind(AUTOMATIONS_KEY).first<{ data: string }>()
    return row?.data ? parseAutomationList(row.data) : []
  } catch {
    return []
  }
}

async function writeAutomations(list: Automation[]): Promise<void> {
  const d1 = await rawD1()
  const data = JSON.stringify(list.slice(0, MAX_AUTOMATIONS))
  const updated = await d1.prepare('UPDATE `eg_kv` SET `data` = ? WHERE `key` = ?').bind(data, AUTOMATIONS_KEY).run()
  if (!updated.meta?.changes) await d1.prepare('INSERT INTO `eg_kv` (`key`, `data`) VALUES (?, ?)').bind(AUTOMATIONS_KEY, data).run()
}

/** Adds or replaces one item (matched by id) and returns the whole list. */
export async function saveAutomation(item: Automation): Promise<Automation[]> {
  const list = await readAutomations()
  const stamped = { ...item, updatedAt: new Date().toISOString() }
  const index = list.findIndex((a) => a.id === item.id)
  if (index >= 0) list[index] = stamped
  else if (list.length >= MAX_AUTOMATIONS) throw new Error(`You can have up to ${MAX_AUTOMATIONS} email templates.`)
  else list.push(stamped)
  await writeAutomations(list)
  return list
}

export async function deleteAutomation(id: string): Promise<Automation[]> {
  const list = (await readAutomations()).filter((a) => a.id !== id)
  await writeAutomations(list)
  return list
}
