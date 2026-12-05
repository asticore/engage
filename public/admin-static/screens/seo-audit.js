/* SEO audit screen, static version. Port of SeoAuditClient.tsx. Reads and saves through the same JSON route. Admin, or a role that can read some places. */
(function () {
  'use strict'

  var AUDIT_COLLECTIONS = ['pages', 'posts', 'products', 'events']
  var SCORE_RANK = { bad: 0, ok: 1, info: 2, good: 3 }
  var PROBLEMS_SHOWN = 3
  var SEO_TITLE_MAX = 300
  var META_DESCRIPTION_MAX = 1000
  var CONTROL_TAG = /^(A|INPUT|TEXTAREA|SELECT|BUTTON|LABEL)$/
  var ROUTE = '/api/admin-seo-audit'

  // ---- Pure helpers: ports of auditFilters.ts and auditEdits.ts ----

  function extend(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i] || {}
      for (var k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k]
      }
    }
    return target
  }

  function defaultFilters() {
    return { collection: 'all', score: 'all', missingKeyphrase: false, cornerstoneOnly: false, orphanOnly: false, problemText: '', sort: 'worst' }
  }

  function filterAuditRows(rows, filters) {
    var needle = filters.problemText.trim().toLowerCase()
    return rows.filter(function (row) {
      if (filters.collection !== 'all' && row.collection !== filters.collection) return false
      if (filters.score !== 'all' && row.seoScore !== filters.score) return false
      if (filters.missingKeyphrase && row.hasKeyphrase) return false
      if (filters.cornerstoneOnly && !row.cornerstone) return false
      if (filters.orphanOnly && !row.orphan) return false
      if (needle && !row.problems.some(function (problem) { return problem.toLowerCase().indexOf(needle) !== -1 })) return false
      return true
    })
  }

  function sortAuditRows(rows, sort) {
    var copy = rows.slice()
    if (sort === 'title') return copy.sort(function (a, b) { return a.title.localeCompare(b.title) })
    var direction = sort === 'worst' ? 1 : -1
    return copy.sort(function (a, b) {
      return direction * (SCORE_RANK[a.seoScore] - SCORE_RANK[b.seoScore]) || a.title.localeCompare(b.title)
    })
  }

  function rowKey(row) {
    return row.collection + '-' + row.id
  }

  /** The rows with an edit that changes something, in the shape the API takes. */
  function changedSeoRows(rows, edits) {
    var out = []
    rows.forEach(function (row) {
      var edit = edits[rowKey(row)]
      if (!edit) return
      var change = { collection: row.collection, id: row.id }
      if (edit.metaTitle !== undefined && edit.metaTitle.trim() !== row.metaTitle) change.metaTitle = edit.metaTitle
      if (edit.metaDescription !== undefined && edit.metaDescription.trim() !== row.metaDescription) change.metaDescription = edit.metaDescription
      if (change.metaTitle !== undefined || change.metaDescription !== undefined) out.push(change)
    })
    return out
  }

  // ---- Labels (looked up when the screen is drawn, so the language file is loaded) ----

  function collectionLabel(key) {
    return { pages: AdminT('Pages'), posts: AdminT('Blog'), products: AdminT('Products'), events: AdminT('Events') }[key]
  }

  function typeLabel(key) {
    return { pages: AdminT('Page'), posts: AdminT('Post'), products: AdminT('Product'), events: AdminT('Event') }[key]
  }

  function statusText(status) {
    if (status === 'good') return AdminT('Good')
    if (status === 'ok') return AdminT('Could be better')
    if (status === 'bad') return AdminT('Needs work')
    return AdminT('For information')
  }

  // ---- Screen state ----

  var S = null
  var collections = []
  var data = null
  var state = 'loading'
  var filters = defaultFilters()
  var filtersOpen = true
  var edits = {}
  var errors = {}
  var saving = false
  var refs = {}
  var ui = {}

  function adminHref(href) {
    var root = S.shell.adminRoot || '/admin'
    return String(href).replace(/^\/admin(?=\/|$)/, function () { return root })
  }

  function insideControl(node, stop) {
    while (node && node !== stop) {
      if (node.nodeType === 1 && CONTROL_TAG.test(node.tagName)) return true
      node = node.parentNode
    }
    return false
  }

  function dot(status) {
    var text = statusText(status)
    return S.el('span', { class: 'sa-dot sa-dot--' + status, role: 'img', 'aria-label': text, title: text })
  }

  function visibleRows() {
    return data ? sortAuditRows(filterAuditRows(data.rows, filters), filters.sort) : []
  }

  function setNotice(text) {
    ui.notice.textContent = text
  }

  function setState(next) {
    state = next
    ui.loading.hidden = next !== 'loading'
    ui.error.hidden = next !== 'error'
    ui.ready.hidden = next !== 'ready'
    if (next === 'ready') renderAll()
  }

  function loadAudit() {
    return S.api(ROUTE, { cache: 'no-store' }).then(function (r) {
      if (!r.ok || !r.body || !r.body.rows) throw new Error('Audit request failed')
      data = r.body
      setState('ready')
    }).catch(function () {
      setState('error')
    })
  }

  function renderAll() {
    renderBanner(data.siteStatus)
    renderSitewide(data.sitewide || [])
    renderTiles(data.summary)
    renderTable()
    updateSavebar()
  }

  function renderBanner(siteStatus) {
    ui.banner.textContent = ''
    if (!siteStatus || !siteStatus.hidden) return
    ui.banner.appendChild(S.el('p', { class: 'sa-hidden-banner', role: 'status' }, [
      S.el('strong', { text: AdminT('Site is hidden from search engines.') }),
      document.createTextNode(' ' + (siteStatus.summary || '') + ' ' + AdminT('These results do not reflect what search engines will see after launch.')),
    ]))
  }

  function renderSitewide(checks) {
    ui.sitewide.textContent = ''
    if (checks.length === 0) return
    var list = S.el('ul', { class: 'sa-sitewide__list' })
    checks.forEach(function (check) {
      list.appendChild(S.el('li', { class: 'sa-sitewide__item' }, [
        dot(check.status),
        S.el('strong', { text: check.label || '' }),
        S.el('span', { class: 'sa-muted', text: check.message || '' }),
      ]))
    })
    ui.sitewide.appendChild(S.el('section', { class: 'sa-sitewide', 'aria-label': AdminT('Site-wide checks') }, [
      S.el('h2', { class: 'sa-results__heading', text: AdminT('Site-wide checks') }),
      list,
    ]))
  }

  function renderTiles(summary) {
    var tiles = [
      [summary.total, AdminT('Items checked')],
      [summary.good, AdminT('Good')],
      [summary.ok, AdminT('Could be better')],
      [summary.bad, AdminT('Needs work')],
      [summary.missingKeyphrase, AdminT('No focus keyphrase')],
      [summary.missingMetaDescription, AdminT('No meta description')],
      [summary.noIndex, AdminT('Hidden from search engines')],
      [summary.cornerstone, 'Cornerstone'],
      [summary.orphans, 'Pages with no links to them'],
    ]
    ui.tiles.textContent = ''
    tiles.forEach(function (tile) {
      ui.tiles.appendChild(S.el('div', { class: 'sa-tile' }, [
        S.el('div', { class: 'sa-tile__value', text: String(tile[0]) }),
        S.el('div', { class: 'sa-tile__label', text: tile[1] }),
      ]))
    })
  }

  // Filters change: the results table is rebuilt, the controls stay.
  function renderTable() {
    var visible = visibleRows()
    ui.heading.textContent = 'Results (' + visible.length + ')'
    ui.tableHolder.textContent = ''
    refs = {}
    if (!data) return
    if (data.rows.length === 0) {
      ui.tableHolder.appendChild(S.el('p', { class: 'sa-muted', text: AdminT('Nothing to check yet. Publish a page, post, product or event.') }))
    } else if (visible.length === 0) {
      ui.tableHolder.appendChild(S.el('p', { class: 'sa-muted', text: AdminT('No items match these filters.') }))
    } else {
      ui.tableHolder.appendChild(buildTable(visible))
    }
  }

  function buildTable(rows) {
    var headers = [
      AdminT('Score'), AdminT('Readability'), AdminT('Title'), AdminT('Type'), AdminT('Focus keyphrase'),
      AdminT('SEO title'), AdminT('Meta description'), AdminT('Problems'), AdminT('Links'), AdminT('Search engines'),
    ]
    var thead = S.el('thead', {}, [S.el('tr', {}, headers.map(function (text) {
      return S.el('th', { scope: 'col', text: text })
    }))])
    var tbody = S.el('tbody', {}, rows.map(buildRow))
    return S.el('div', { class: 'sa-table-wrap' }, [S.el('table', { class: 'sa-table' }, [thead, tbody])])
  }

  /** The value shown in an editable cell: the pending edit when there is one, else the saved value. */
  function cellValue(row, field) {
    var edit = edits[rowKey(row)]
    if (edit && edit[field] !== undefined) return edit[field]
    return row[field] || ''
  }

  function kindOf(row, message) {
    var list = row.findings || []
    for (var i = 0; i < list.length; i++) {
      if (list[i].message === message) return list[i].kind
    }
    return null
  }

  function problemsCell(row) {
    var td = S.el('td')
    var problems = row.problems || []
    if (problems.length === 0) {
      td.appendChild(S.el('span', { class: 'sa-muted', text: AdminT('None') }))
      return td
    }
    var shown = problems.slice(0, PROBLEMS_SHOWN)
    var extra = problems.length - shown.length
    var list = S.el('ul', { class: 'sa-problems' })
    shown.forEach(function (problem) {
      var kind = kindOf(row, problem)
      var item = S.el('li')
      if (kind) item.appendChild(S.el('span', { class: 'sa-kind sa-kind--' + kind, text: kind === 'seo' ? 'SEO' : AdminT('Accessibility') }))
      item.appendChild(document.createTextNode(' ' + problem))
      list.appendChild(item)
    })
    if (extra > 0) list.appendChild(S.el('li', { class: 'sa-muted', text: 'and ' + extra + ' more' }))
    td.appendChild(list)
    return td
  }

  function linksCell(row) {
    var td = S.el('td')
    if (row.collection !== 'pages') {
      td.appendChild(S.el('span', { class: 'sa-muted', text: '-' }))
      return td
    }
    if (row.orphan) td.appendChild(S.el('span', { class: 'sa-orphan', text: AdminT('No links to this page') }))
    var suggestions = row.linkSuggestions || []
    if (suggestions.length > 0) {
      var list = S.el('ul', { class: 'sa-suggestions', 'aria-label': AdminT('Pages to link to') })
      suggestions.forEach(function (item) {
        list.appendChild(S.el('li', {}, [document.createTextNode(item.title + ' '), S.el('span', { class: 'sa-slug', text: item.href })]))
      })
      td.appendChild(list)
    } else if (!row.orphan) {
      td.appendChild(S.el('span', { class: 'sa-muted', text: AdminT('None') }))
    }
    return td
  }

  function buildRow(row) {
    var key = rowKey(row)
    var edit = edits[key]
    var tr = S.el('tr', { class: 'sa-row' })
    tr.addEventListener('click', function (event) {
      if (insideControl(event.target, tr)) return
      location.assign(adminHref(row.editHref))
    })

    var titleChildren = [S.el('a', { class: 'sa-title', href: adminHref(row.editHref), text: row.title || AdminT('(untitled)') })]
    if (row.slug) titleChildren.push(S.el('div', { class: 'sa-slug', text: '/' + row.slug }))
    if (row.cornerstone) titleChildren.push(S.el('div', { class: 'sa-slug', text: AdminT('Cornerstone') }))
    var titleCell = S.el('td', {}, titleChildren)

    var titleInput = S.el('input', {
      class: 'sa-edit-input' + (edit && edit.metaTitle !== undefined ? ' sa-edit-changed' : ''),
      type: 'text',
      'aria-label': 'SEO title for ' + (row.title || AdminT('untitled')),
      maxlength: String(SEO_TITLE_MAX),
    })
    titleInput.value = cellValue(row, 'metaTitle')
    titleInput.addEventListener('input', function () { onEdit(row, 'metaTitle', titleInput.value) })
    var seoCell = S.el('td', {}, [titleInput])
    if (errors[key]) seoCell.appendChild(S.el('div', { class: 'sa-error-text', text: errors[key] }))

    var descArea = S.el('textarea', {
      class: 'sa-edit-area' + (edit && edit.metaDescription !== undefined ? ' sa-edit-changed' : ''),
      'aria-label': 'Meta description for ' + (row.title || AdminT('untitled')),
      maxlength: String(META_DESCRIPTION_MAX),
    })
    descArea.value = cellValue(row, 'metaDescription')
    descArea.addEventListener('input', function () { onEdit(row, 'metaDescription', descArea.value) })
    var note = S.el('div', { class: 'sa-muted', text: AdminT('Not saved yet'), hidden: edit === undefined })
    var descCell = S.el('td', {}, [descArea, note])
    refs[key] = { title: titleInput, desc: descArea, note: note }

    var keyphraseCell = row.hasKeyphrase
      ? S.el('td', { text: AdminT('Set') })
      : S.el('td', {}, [S.el('span', { class: 'sa-missing', text: AdminT('Missing') })])

    var searchCell = row.noIndex
      ? S.el('td', {}, [S.el('span', { class: 'sa-missing', text: AdminT('Hidden') })])
      : S.el('td', { text: AdminT('Shown') })

    tr.appendChild(S.el('td', {}, [dot(row.seoScore)]))
    tr.appendChild(S.el('td', {}, [dot(row.readabilityScore)]))
    tr.appendChild(titleCell)
    tr.appendChild(S.el('td', { text: typeLabel(row.collection) }))
    tr.appendChild(keyphraseCell)
    tr.appendChild(seoCell)
    tr.appendChild(descCell)
    tr.appendChild(problemsCell(row))
    tr.appendChild(linksCell(row))
    tr.appendChild(searchCell)
    return tr
  }

  /** Typing: only the changed-state bits of this row and the save bar are updated, so the field keeps focus. */
  function onEdit(row, field, value) {
    var key = rowKey(row)
    var next = extend({}, edits[key])
    next[field] = value
    edits[key] = next
    setNotice('')
    refreshRow(key)
    updateSavebar()
  }

  function refreshRow(key) {
    var ref = refs[key]
    var edit = edits[key]
    if (!ref) return
    ref.title.className = 'sa-edit-input' + (edit && edit.metaTitle !== undefined ? ' sa-edit-changed' : '')
    ref.desc.className = 'sa-edit-area' + (edit && edit.metaDescription !== undefined ? ' sa-edit-changed' : '')
    ref.note.hidden = edit === undefined
  }

  function updateSavebar() {
    var pending = data && state === 'ready' ? changedSeoRows(data.rows, edits) : []
    ui.save.textContent = saving
      ? AdminT('Saving...')
      : 'Save ' + pending.length + ' ' + (pending.length === 1 ? AdminT('change') : AdminT('changes'))
    ui.save.disabled = saving || pending.length === 0
    ui.discard.hidden = pending.length === 0
    ui.discard.disabled = saving
  }

  // Saves every changed row in one request. Rows that saved leave the edit list and the audit is read again;
  // rows that failed keep their edits and show the reason.
  function saveEdits() {
    if (state !== 'ready' || !data) return
    var pending = changedSeoRows(data.rows, edits)
    if (pending.length === 0) return
    saving = true
    setNotice('')
    updateSavebar()
    S.api(ROUTE, { method: 'POST', json: { rows: pending } }).then(function (r) {
      var body = r.body || {}
      if (!r.ok || !body.results) {
        setNotice(body.error || AdminT('The changes could not be saved. Try again.'))
        return
      }
      var nextErrors = {}
      var saved = []
      body.results.forEach(function (result) {
        var key = result.collection + '-' + result.id
        if (result.ok) saved.push(key)
        else nextErrors[key] = result.error || AdminT('Could not save.')
      })
      errors = nextErrors
      saved.forEach(function (key) { delete edits[key] })
      var failed = body.results.length - saved.length
      if (failed === 0) {
        setNotice('Saved ' + saved.length + ' ' + (saved.length === 1 ? AdminT('row') : AdminT('rows')) + '.')
      } else {
        setNotice('Saved ' + saved.length + '. ' + failed + ' ' + AdminT('could not be saved (see the notes in the table).'))
      }
      loadAudit()
    }).catch(function () {
      setNotice(AdminT('The changes could not be saved. Check the connection and try again.'))
    }).then(function () {
      saving = false
      updateSavebar()
    })
  }

  function discardEdits() {
    edits = {}
    errors = {}
    renderTable()
    updateSavebar()
  }

  // ---- Building the screen once; the parts that change are updated by the functions above ----

  function fieldEl(label, control) {
    return S.el('label', { class: 'sa-field' }, [S.el('span', { class: 'sa-field__label', text: label }), control])
  }

  function selectEl(value, options, onChange) {
    var select = S.el('select', {}, options.map(function (option) {
      return S.el('option', { value: option.value, text: option.label })
    }))
    select.value = value
    select.addEventListener('change', function () { onChange(select.value) })
    return select
  }

  function checkEl(label, checked, onChange) {
    var input = S.el('input', { type: 'checkbox' })
    input.checked = checked
    input.addEventListener('change', function () { onChange(input.checked) })
    return S.el('label', { class: 'sa-check' }, [input, S.el('span', { text: label })])
  }

  function buildFilters() {
    var placeOptions = [{ value: 'all', label: AdminT('All places') }]
    collections.forEach(function (key) { placeOptions.push({ value: key, label: collectionLabel(key) }) })
    var scoreOptions = [
      { value: 'all', label: AdminT('Any score') },
      { value: 'bad', label: AdminT('Needs work') },
      { value: 'ok', label: AdminT('Could be better') },
      { value: 'good', label: AdminT('Good') },
    ]
    var sortOptions = [
      { value: 'worst', label: AdminT('Needs work first') },
      { value: 'best', label: AdminT('Good first') },
      { value: 'title', label: AdminT('Title A to Z') },
    ]
    var problemInput = S.el('input', { type: 'text', placeholder: AdminT('for example: meta description') })
    problemInput.value = filters.problemText
    problemInput.addEventListener('input', function () {
      filters.problemText = problemInput.value
      renderTable()
    })

    var grid = S.el('div', { class: 'sa-filters' }, [
      fieldEl(AdminT('Place'), selectEl(filters.collection, placeOptions, function (v) { filters.collection = v; renderTable() })),
      fieldEl(AdminT('Score'), selectEl(filters.score, scoreOptions, function (v) { filters.score = v; renderTable() })),
      fieldEl(AdminT('Problem contains'), problemInput),
      fieldEl(AdminT('Sort by'), selectEl(filters.sort, sortOptions, function (v) { filters.sort = v; renderTable() })),
      checkEl(AdminT('Missing focus keyphrase only'), filters.missingKeyphrase, function (v) { filters.missingKeyphrase = v; renderTable() }),
      checkEl('Cornerstone only', filters.cornerstoneOnly, function (v) { filters.cornerstoneOnly = v; renderTable() }),
      checkEl('Pages with no links to them', filters.orphanOnly, function (v) { filters.orphanOnly = v; renderTable() }),
    ])

    var body = S.el('div', { class: 'sa-collapse__body', id: 'sa-filters-body' }, [grid])
    body.hidden = !filtersOpen
    var chevron = S.el('span', { class: 'sa-collapse__chevron', 'aria-hidden': 'true', text: filtersOpen ? '▾' : '▸' })
    var toggle = S.el('button', { type: 'button', class: 'sa-collapse__toggle', 'aria-expanded': String(filtersOpen), 'aria-controls': 'sa-filters-body' }, [
      chevron,
      S.el('span', { class: 'sa-collapse__title', text: AdminT('Filters') }),
    ])
    toggle.addEventListener('click', function () {
      filtersOpen = !filtersOpen
      body.hidden = !filtersOpen
      toggle.setAttribute('aria-expanded', String(filtersOpen))
      chevron.textContent = filtersOpen ? '▾' : '▸'
    })
    return S.el('section', { class: 'sa-collapse' }, [S.el('h2', { class: 'sa-collapse__heading' }, [toggle]), body])
  }

  function buildResults() {
    ui.heading = S.el('h2', { class: 'sa-results__heading' })
    ui.notice = S.el('span', { role: 'status' })
    ui.save = S.el('button', { type: 'button' })
    ui.discard = S.el('button', { type: 'button', text: AdminT('Discard changes'), hidden: true })
    ui.save.addEventListener('click', saveEdits)
    ui.discard.addEventListener('click', discardEdits)
    ui.tableHolder = S.el('div')
    return S.el('section', { class: 'sa-results', 'aria-label': AdminT('Audit results') }, [
      ui.heading,
      S.el('div', { class: 'sa-savebar' }, [ui.save, ui.discard, ui.notice]),
      ui.tableHolder,
    ])
  }

  function loadPanel(name, holder) {
    var panels = window.SeoAuditPanels
    if (panels && typeof panels[name] === 'function') panels[name](S, holder)
  }

  document.addEventListener('admin-static-ready', function () {
    S = window.AdminStatic
    var main = S.main
    main.textContent = ''
    var allowed = S.shell.screens ? S.shell.screens.seoAudit : null
    if (!allowed) {
      main.appendChild(S.el('h1', { text: AdminT('SEO audit') }))
      main.appendChild(S.el('p', { class: 'as-muted', text: AdminT('You do not have permission to open this screen.') }))
      return
    }
    collections = allowed

    ui.banner = S.el('div')
    main.appendChild(ui.banner)

    ui.sitewide = S.el('div')
    ui.tiles = S.el('div', { class: 'sa-tiles' })
    ui.loading = S.el('p', { class: 'sa-muted', text: AdminT('Checking content...') })
    ui.error = S.el('p', { class: 'sa-alert', role: 'alert', text: AdminT('The audit could not load. Refresh the page to try again.'), hidden: true })
    ui.ready = S.el('div', { hidden: true }, [ui.sitewide, ui.tiles, buildFilters(), buildResults()])

    var holderSite = S.el('div')
    var holderLinks = S.el('div')
    var introText = AdminT('Checks every published page, post, product and event for search engine and readability problems. Click a row to edit it.')
    if (collections.length !== AUDIT_COLLECTIONS.length) introText += ' ' + AdminT('Only the places you can edit or read are shown.')

    var page = S.el('div', { class: 'sa-page' }, [
      S.el('header', { class: 'sa-header' }, [
        S.el('h1', { class: 'sa-title-main', text: AdminT('SEO audit') }),
        S.el('p', { class: 'sa-intro', text: introText }),
      ]),
      holderSite,
      holderLinks,
      ui.loading,
      ui.error,
      ui.ready,
    ])
    main.appendChild(page)

    loadPanel('site', holderSite)
    loadPanel('links', holderLinks)

    setState('loading')
    loadAudit()
  })
})()
