/** Sort arrows drawn inside header buttons; they are not part of the column's name. */
const SORT_MARKS = /[▲▼↕↑↓]/g

/**
 * Copies each column header onto its cells as `data-label`, and restores the table roles that the
 * card layout's `display: block` would otherwise drop from the accessibility tree.
 */
export function labelTables(root: HTMLElement): void {
  for (const table of root.querySelectorAll<HTMLTableElement>('.admin-shell__content table, dialog table')) {
    if (table.closest('[data-no-cards], [contenteditable="true"]') || table.getAttribute('role') === 'grid') continue
    const headRow = table.tHead?.rows[table.tHead.rows.length - 1]
    if (!headRow) continue

    const labels: string[] = []
    for (const header of headRow.cells) {
      const text = (header.textContent ?? '').replace(SORT_MARKS, '').trim()
      for (let i = 0; i < header.colSpan; i++) labels.push(text)
    }

    set(table, 'data-cards', '')
    set(table, 'role', 'table')
    for (const section of [table.tHead, ...table.tBodies, table.tFoot]) {
      if (section) set(section, 'role', 'rowgroup')
    }
    for (const row of table.rows) {
      set(row, 'role', 'row')
      let column = 0
      for (const cell of row.cells) {
        const inHead = row.parentElement === table.tHead
        if (cell.tagName === 'TH') set(cell, 'role', inHead ? 'columnheader' : 'rowheader')
        else set(cell, 'role', 'cell')
        // A cell spanning several columns (a detail or "nothing here" row) has no single name.
        if (!inHead) set(cell, 'data-label', cell.colSpan > 1 ? '' : (labels[column] ?? ''))
        column += cell.colSpan
      }
    }
  }
}

function set(element: Element, name: string, value: string): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}
