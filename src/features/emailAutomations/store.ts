import { rawD1 } from '@/features/ecommerce/server/db'

import { AUTOMATIONS_KEY, MAX_AUTOMATIONS, parseAutomationList, type Automation } from './model'
import { MAX_PARTS, PARTS_KEY, parsePartList, type EmailPart } from './parts'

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

async function writeKv(key: string, data: string): Promise<void> {
  const d1 = await rawD1()
  const updated = await d1.prepare('UPDATE `eg_kv` SET `data` = ? WHERE `key` = ?').bind(data, key).run()
  if (!updated.meta?.changes) await d1.prepare('INSERT INTO `eg_kv` (`key`, `data`) VALUES (?, ?)').bind(key, data).run()
}

const writeAutomations = (list: Automation[]): Promise<void> => writeKv(AUTOMATIONS_KEY, JSON.stringify(list.slice(0, MAX_AUTOMATIONS)))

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

/** Saved email headers and footers (see parts.ts). Same kind of row as the automations. */
export async function readParts(): Promise<EmailPart[]> {
  try {
    const d1 = await rawD1()
    const row = await d1.prepare('SELECT `data` FROM `eg_kv` WHERE `key` = ?').bind(PARTS_KEY).first<{ data: string }>()
    return row?.data ? parsePartList(row.data) : []
  } catch {
    return []
  }
}

export async function savePart(item: EmailPart): Promise<EmailPart[]> {
  const list = await readParts()
  const stamped = { ...item, updatedAt: new Date().toISOString() }
  const index = list.findIndex((p) => p.id === item.id)
  if (index >= 0) list[index] = stamped
  else if (list.length >= MAX_PARTS) throw new Error(`You can have up to ${MAX_PARTS} saved headers and footers.`)
  else list.push(stamped)
  await writeKv(PARTS_KEY, JSON.stringify(list.slice(0, MAX_PARTS)))
  return list
}

export async function deletePart(id: string): Promise<EmailPart[]> {
  const list = (await readParts()).filter((p) => p.id !== id)
  await writeKv(PARTS_KEY, JSON.stringify(list))
  return list
}
