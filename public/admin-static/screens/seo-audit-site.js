/* Site audit panel, static version. Port of SiteAuditPanel.tsx (the site audit, item 16o).
   Crawls this site's own pages in steps (POST /api/admin-seo-crawl), then shows health tiles, issue cards and a
   filterable, sortable table of every page, with a details pane, CSV export, noindex and 301 redirect actions.
   The main screen calls window.SeoAuditPanels.site(api, holder). This file adds no document-level listeners;
   every listener belongs to a control in the panel. */
(function () {
  'use strict'

  var CRAWL_URL = '/api/admin-seo-crawl'
  var STEP_GUARD = 500
  var ADMIN_ROOT = '/admin'

  window.SeoAuditPanels = window.SeoAuditPanels || {}

  // Same as the React nullish-coalescing operator: only null and undefined take the fallback.
  function orFallback(value, fallback) {
    return value === undefined || value === null ? fallback : value
  }

  function contains(list, item) {
    return list.indexOf(item) !== -1
  }

  function msgOf(err, fallback) {
    return err && err.message ? err.message : fallback
  }

  function txt(value) {
    return document.createTextNode(String(value))
  }

  function dataField(row, key) {
    return row.data ? row.data[key] : undefined
  }

  function strLen(value) {
    return String(orFallback(value, '')).length
  }

  function kb(bytes) {
    return bytes ? Math.round(bytes / 1024) : null
  }

  function countOf(list) {
    return list ? list.length : 0
  }

  function endsWith(text, tail) {
    return text.length >= tail.length && text.slice(text.length - tail.length) === tail
  }

  // Same as titlePixelWidth in src/features/seo/crawl/issues.ts. Each code point counts once; a surrogate pair is one character.
  function titlePixelWidth(title) {
    var width = 0
    for (var i = 0; i < title.length; i++) {
      var ch = title.charAt(i)
      var code = title.charCodeAt(i)
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < title.length) {
        i += 1
        width += 9
        continue
      }
      width += /[il.,;:'|!]/.test(ch) ? 4 : /[tfjr ]/.test(ch) ? 6 : /[mwMW]/.test(ch) ? 14 : /[A-Z]/.test(ch) ? 11 : 9
    }
    return width
  }

  function kindLabel(kind) {
    if (kind === 'seo') return AdminT('SEO')
    if (kind === 'accessibility') return AdminT('Accessibility')
    if (kind === 'technical') return AdminT('Technical')
    return ''
  }

  function severityLabel(severity) {
    if (severity === 'error') return AdminT('Error')
    if (severity === 'warning') return AdminT('Warning')
    if (severity === 'notice') return AdminT('Notice')
    return ''
  }

  function collectionLabel(slug) {
    if (slug === 'pages') return AdminT('Page')
    if (slug === 'posts') return AdminT('Post')
    if (slug === 'products') return AdminT('Product')
    if (slug === 'events') return AdminT('Event')
    return undefined
  }

  var SNIPPET_LABELS = null

  // Labels of the rich result types (same catalogue as SNIPPET_TYPES in src/features/seo/snippets.ts).
  function snippetLabel(id) {
    if (!SNIPPET_LABELS) {
      SNIPPET_LABELS = {
        'paragraph': AdminT('Paragraph (short answer)'),
        'list': AdminT('Bullet or numbered list'),
        'table': AdminT('Table'),
        'video': AdminT('Video'),
        'faq': AdminT('FAQ (markup only)'),
        'howto': AdminT('How-to (markup only)'),
        'article': AdminT('Article'),
        'breadcrumb': AdminT('Breadcrumb'),
        'carousel': AdminT('Carousel'),
        'course': AdminT('Course list'),
        'dataset': AdminT('Dataset'),
        'forum': AdminT('Discussion forum'),
        'education-qa': AdminT('Education Q&A'),
        'employer-rating': AdminT('Employer aggregate rating'),
        'event': AdminT('Event'),
        'image-metadata': AdminT('Image metadata'),
        'job': AdminT('Job posting'),
        'local-business': AdminT('Local business'),
        'math-solver': AdminT('Math solver'),
        'movie': AdminT('Movie'),
        'organization': AdminT('Organization'),
        'product': AdminT('Product'),
        'profile': AdminT('Profile page'),
        'qa': AdminT('Q&A'),
        'recipe': AdminT('Recipe'),
        'review': AdminT('Review snippet'),
        'software': AdminT('Software app'),
        'speakable': AdminT('Speakable'),
        'paywall': AdminT('Subscription and paywalled content'),
        'vacation-rental': AdminT('Vacation rental')
      }
    }
    return Object.prototype.hasOwnProperty.call(SNIPPET_LABELS, id) ? SNIPPET_LABELS[id] : id
  }

  // Same as indexabilityOf in src/features/seo/crawl/table.ts.
  function indexabilityOf(row) {
    var code = orFallback(row.statusCode, 0)
    if (row.redirectHops > 0 || (code >= 300 && code < 400)) return { indexable: false, reason: AdminT('Redirects elsewhere') }
    if (code >= 400) return { indexable: false, reason: 'Error ' + code }
    if (/noindex/.test(orFallback(dataField(row, 'robots'), ''))) return { indexable: false, reason: AdminT('noindex') }
    var canonical = dataField(row, 'canonical')
    if (canonical) {
      var clean = canonical.replace(/^https?:\/\/[^/]+/i, '').replace(/\/$/, '') || '/'
      var own = row.path.replace(/\/$/, '') || '/'
      if (clean !== own) return { indexable: false, reason: AdminT('Canonical points elsewhere') }
    }
    if (contains(row.issues, 'status-5xx')) return { indexable: false, reason: AdminT('Server error') }
    return { indexable: true, reason: '' }
  }

  function h1Text(row) {
    var headings = row.data ? row.data.headings : null
    if (!headings) return ''
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].level === 1) return orFallback(headings[i].text, '')
    }
    return ''
  }

  var COLUMN_CACHE = null

  // The table columns, in the order of COLUMNS in src/features/seo/crawl/table.ts. Built on first use so that the
  // translated labels are read after the translations have loaded.
  function getColumns() {
    if (COLUMN_CACHE) return COLUMN_CACHE
    COLUMN_CACHE = [
      { id: 'path', label: AdminT('Address'), defaultOn: true, value: function (r) { return r.path } },
      { id: 'type', label: AdminT('Type'), defaultOn: true, value: function (r) { return r.collection ? orFallback(collectionLabel(r.collection), r.collection) : AdminT('Other') } },
      { id: 'status', label: AdminT('Status code'), numeric: true, defaultOn: true, value: function (r) { return r.statusCode } },
      { id: 'indexable', label: AdminT('Indexable'), defaultOn: true, value: function (r) { return indexabilityOf(r).indexable ? AdminT('Yes') : AdminT('No') } },
      { id: 'reason', label: AdminT('Indexability reason'), value: function (r) { return indexabilityOf(r).reason } },
      { id: 'title', label: AdminT('Title'), defaultOn: true, value: function (r) { return orFallback(dataField(r, 'title'), '') } },
      { id: 'titleLen', label: AdminT('Title length'), numeric: true, value: function (r) { return r.data ? strLen(r.data.title) : null } },
      { id: 'titlePx', label: AdminT('Title width (px)'), numeric: true, value: function (r) { return r.data ? titlePixelWidth(String(orFallback(r.data.title, ''))) : null } },
      { id: 'desc', label: AdminT('Meta description'), value: function (r) { return orFallback(dataField(r, 'metaDescription'), '') } },
      { id: 'descLen', label: AdminT('Description length'), numeric: true, value: function (r) { return r.data ? strLen(r.data.metaDescription) : null } },
      { id: 'h1', label: AdminT('H1'), value: function (r) { return h1Text(r) } },
      { id: 'h1Count', label: AdminT('H1 count'), numeric: true, value: function (r) { return orFallback(dataField(r, 'h1Count'), null) } },
      { id: 'h2Count', label: AdminT('H2 count'), numeric: true, value: function (r) { return orFallback(dataField(r, 'h2Count'), null) } },
      { id: 'words', label: AdminT('Word count'), numeric: true, defaultOn: true, value: function (r) { return orFallback(dataField(r, 'wordCount'), null) } },
      { id: 'reading', label: AdminT('Reading time (min)'), numeric: true, value: function (r) { return orFallback(dataField(r, 'readingMinutes'), null) } },
      { id: 'bytes', label: AdminT('HTML size (bytes)'), numeric: true, value: function (r) { return r.bytes } },
      { id: 'ms', label: AdminT('Response time (ms)'), numeric: true, defaultOn: true, value: function (r) { return r.responseMs } },
      { id: 'tapSmall', label: AdminT('Small tap targets'), numeric: true, value: function (r) { return orFallback(dataField(r, 'smallTapTargets'), null) } },
      { id: 'depth', label: AdminT('Crawl depth'), numeric: true, value: function (r) { return r.depth } },
      { id: 'inLinks', label: AdminT('Internal links in'), numeric: true, defaultOn: true, value: function (r) { return r.inLinks } },
      { id: 'outInternal', label: AdminT('Internal links out'), numeric: true, value: function (r) { return r.outInternal } },
      { id: 'outExternal', label: AdminT('External links out'), numeric: true, value: function (r) { return r.outExternal } },
      { id: 'broken', label: AdminT('Broken links'), numeric: true, value: function (r) { return r.brokenLinks } },
      { id: 'redirect', label: AdminT('Redirect chain'), value: function (r) { return r.redirectHops > 0 ? r.redirectHops + ' ' + (r.redirectHops === 1 ? 'hop' : 'hops') + ' to ' + orFallback(r.redirectTo, '') : '' } },
      { id: 'canonical', label: AdminT('Canonical'), value: function (r) { return orFallback(dataField(r, 'canonical'), '') } },
      { id: 'hreflang', label: 'hreflang', numeric: true, value: function (r) { return r.data ? countOf(r.data.hreflang) : null } },
      { id: 'lang', label: AdminT('Language'), value: function (r) { return orFallback(dataField(r, 'lang'), '') } },
      { id: 'images', label: AdminT('Images'), numeric: true, value: function (r) { return orFallback(dataField(r, 'imageCount'), null) } },
      { id: 'noAlt', label: AdminT('Images missing alt'), numeric: true, value: function (r) { return orFallback(dataField(r, 'imagesMissingAlt'), null) } },
      { id: 'imageBytes', label: AdminT('Image files total (KB)'), numeric: true, value: function (r) { return kb(dataField(r, 'imageBytes')) } },
      { id: 'largestImage', label: AdminT('Largest image (KB)'), numeric: true, value: function (r) { return kb(dataField(r, 'largestImageBytes')) } },
      { id: 'modified', label: AdminT('Last modified'), value: function (r) { var m = dataField(r, 'lastModified'); return m ? m.slice(0, 10) : '' } },
      { id: 'schema', label: AdminT('Structured data types'), value: function (r) { return r.data ? r.data.jsonLdTypes.join(', ') : '' } },
      { id: 'snippets', label: AdminT('Snippet types'), value: function (r) { return r.data ? r.data.snippetTypes.map(function (id) { return snippetLabel(id) }).join(', ') : '' } },
      { id: 'og', label: AdminT('Open Graph'), value: function (r) { return r.data ? (r.data.ogComplete ? AdminT('Complete') : AdminT('Missing')) : '' } },
      { id: 'issues', label: AdminT('Issues'), numeric: true, defaultOn: true, value: function (r) { return r.issues.length } }
    ]
    return COLUMN_CACHE
  }

  function findColumn(id) {
    var found = getColumns().filter(function (c) { return c.id === id })
    return found[0]
  }

  function defaultColumnIds() {
    return getColumns().filter(function (c) { return c.defaultOn }).map(function (c) { return c.id })
  }

  // Same as moveColumn in src/features/seo/crawl/table.ts.
  function moveColumn(ids, id, to) {
    var from = ids.indexOf(id)
    if (from < 0) return ids.slice()
    var next = ids.filter(function (x) { return x !== id })
    next.splice(Math.max(0, Math.min(next.length, to)), 0, id)
    return next
  }

  function emptyFilter() {
    return { issue: null, search: '', type: 'all', severity: 'all', indexable: 'all' }
  }

  // Same as filterRows in src/features/seo/crawl/table.ts. `index` is the issue catalogue keyed by id.
  function filterRows(rows, filter, index) {
    var needle = filter.search.trim().toLowerCase()
    return rows.filter(function (row) {
      if (row.state !== 'done') return false
      if (filter.issue && !contains(row.issues, filter.issue)) return false
      if (filter.severity !== 'all' && !row.issues.some(function (id) { return index[id] && index[id].severity === filter.severity })) return false
      if (filter.type !== 'all' && orFallback(row.collection, 'other') !== filter.type) return false
      if (filter.indexable !== 'all' && indexabilityOf(row).indexable !== (filter.indexable === 'yes')) return false
      if (needle) {
        var haystack = row.path + ' ' + orFallback(dataField(row, 'title'), '') + ' ' + orFallback(dataField(row, 'metaDescription'), '')
        if (haystack.toLowerCase().indexOf(needle) === -1) return false
      }
      return true
    })
  }

  // Same as sortRows in src/features/seo/crawl/table.ts: empty values always sort last.
  function sortRows(rows, columnId, descending) {
    var column = findColumn(columnId)
    if (!column) return rows
    var direction = descending ? -1 : 1
    return rows.slice().sort(function (a, b) {
      var x = column.value(a)
      var y = column.value(b)
      if (x === null && y === null) return 0
      if (x === null) return 1
      if (y === null) return -1
      if (typeof x === 'number' && typeof y === 'number') return direction * (x - y)
      return direction * String(x).localeCompare(String(y))
    })
  }

  // Same as issueCounts in src/features/seo/crawl/table.ts: most severe first, then most common.
  function issueCounts(rows, index) {
    var counts = {}
    var order = []
    rows.forEach(function (row) {
      row.issues.forEach(function (id) {
        if (!counts[id]) {
          counts[id] = 0
          order.push(id)
        }
        counts[id] += 1
      })
    })
    var rank = { error: 0, warning: 1, notice: 2 }
    function severityRank(id) {
      return rank[index[id] && index[id].severity ? index[id].severity : 'notice']
    }
    return order.map(function (id) { return { id: id, count: counts[id] } }).sort(function (a, b) {
      return (severityRank(a.id) - severityRank(b.id)) || (b.count - a.count)
    })
  }

  function csvCell(value) {
    var text = value === null || value === undefined ? '' : String(value)
    // A cell that starts with = + - or @ would run as a formula in a spreadsheet, so it is prefixed.
    var safe = /^[=+\-@\t\r]/.test(text) ? "'" + text : text
    return /[",\n\r]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe
  }

  // Same as toCsv in src/features/seo/crawl/table.ts, with the checks each page fails in a last column.
  function toCsv(rows, columnIds, index) {
    var cols = columnIds.map(function (id) { return findColumn(id) }).filter(function (c) { return Boolean(c) })
    var header = cols.map(function (c) { return c.label }).concat([AdminT('Checks failed')])
    var lines = [header.map(function (h) { return csvCell(h) }).join(',')]
    rows.forEach(function (row) {
      var cells = cols.map(function (c) { return csvCell(c.value(row)) })
      var issues = row.issues.map(function (id) { return orFallback(index[id] && index[id].label, id) }).join('; ')
      cells.push(csvCell(issues))
      lines.push(cells.join(','))
    })
    return lines.join('\r\n')
  }

  // Same as deltaText in src/features/seo/crawl/table.ts.
  function deltaText(current, previous) {
    if (previous === null || previous === undefined) return ''
    var change = current - previous
    return change === 0 ? AdminT('no change') : (change > 0 ? '+' : '') + change
  }

  window.SeoAuditPanels.site = function (api, holder) {
    var el = api.el
    var denied = false
    var data = null
    var issueIndex = {}
    var error = null
    var progress = null
    var running = false
    var cardOpen = true
    var filter = emptyFilter()
    var columnIds = defaultColumnIds()
    var sort = { id: 'issues', desc: true }
    var selected = {}
    var detail = null
    var notice = null
    var redirectTo = ''
    var visible = []
    var selectedRows = []
    // The DOM pieces of the current render. Controls that take typing are built once per render and only their
    // values and states are updated, so the input keeps focus while the table below it is redrawn.
    var refs = null

    function currentRun() {
      return data && data.runs && data.runs[0] ? data.runs[0] : null
    }

    function post(body) {
      return api.api(CRAWL_URL, { json: body }).then(function (res) {
        if (!res.ok) throw new Error((res.body && res.body.error) || AdminT('The request failed.'))
        return res.body
      })
    }

    function setFilter(patch) {
      var next = {}
      Object.keys(filter).forEach(function (key) { next[key] = filter[key] })
      Object.keys(patch).forEach(function (key) { next[key] = patch[key] })
      filter = next
      renderResults()
    }

    function toggleColumn(id) {
      columnIds = contains(columnIds, id) ? columnIds.filter(function (x) { return x !== id }) : columnIds.concat([id])
      renderResults()
    }

    function moveColumnBy(id, step) {
      columnIds = moveColumn(columnIds, id, columnIds.indexOf(id) + step)
      renderResults()
    }

    function computeRows() {
      var pages = data ? data.pages : []
      visible = sortRows(filterRows(pages, filter, issueIndex), sort.id, sort.desc)
      selectedRows = visible.filter(function (r) { return !!selected[r.id] })
    }

    // Redraws everything that depends on the filter, sort, columns, selection or detail. The filter inputs and the
    // redirect field are kept, so typing in them does not lose focus.
    function renderResults() {
      if (!refs || !refs.cards) return
      computeRows()
      renderCards()
      syncFilterControls()
      syncColumnRows()
      renderTable()
      syncBulk()
    }

    function renderCards() {
      var box = refs.cards
      box.textContent = ''
      var done = (data ? data.pages : []).filter(function (p) { return p.state === 'done' })
      var counts = issueCounts(done, issueIndex)
      if (counts.length === 0) {
        box.appendChild(el('p', { class: 'sx-muted', text: AdminT('No issues found.') }))
        return
      }
      counts.forEach(function (card) { box.appendChild(issueCard(card)) })
    }

    function issueCard(card) {
      var def = issueIndex[card.id]
      var button = el('button', {
        type: 'button',
        class: 'sx-card sx-card--' + (def && def.severity ? def.severity : 'notice'),
        'aria-pressed': String(filter.issue === card.id)
      }, [
        el('span', { class: 'sx-card__count', text: String(card.count) }),
        el('span', { class: 'sx-card__label', text: def && def.label ? def.label : card.id }),
        el('span', { class: 'sx-card__kind', text: kindLabel(def && def.kind ? def.kind : 'seo') })
      ])
      button.addEventListener('click', function () {
        setFilter({ issue: filter.issue === card.id ? null : card.id })
      })
      return button
    }

    function selectEl(ariaLabel, choices, onChange) {
      var select = el('select', { 'aria-label': ariaLabel })
      choices.forEach(function (choice) {
        select.appendChild(el('option', { value: choice[0], text: choice[1] }))
      })
      select.addEventListener('change', function () { onChange(select.value) })
      return select
    }

    function buildFilters() {
      var search = el('input', {
        type: 'search',
        placeholder: AdminT('Search address, title or description'),
        'aria-label': AdminT('Search the table')
      })
      search.addEventListener('input', function () { setFilter({ search: search.value }) })
      var typeSel = selectEl(AdminT('Type'), [
        ['all', AdminT('All types')],
        ['pages', AdminT('Pages')],
        ['posts', AdminT('Posts')],
        ['products', AdminT('Products')],
        ['events', AdminT('Events')],
        ['other', AdminT('Other')]
      ], function (v) { setFilter({ type: v }) })
      var severitySel = selectEl(AdminT('Severity'), [
        ['all', AdminT('Any severity')],
        ['error', AdminT('Errors')],
        ['warning', AdminT('Warnings')],
        ['notice', AdminT('Notices')]
      ], function (v) { setFilter({ severity: v }) })
      var indexableSel = selectEl(AdminT('Indexable'), [
        ['all', AdminT('Indexable or not')],
        ['yes', AdminT('Indexable')],
        ['no', AdminT('Not indexable')]
      ], function (v) { setFilter({ indexable: v }) })
      var clear = el('button', { type: 'button', text: AdminT('Clear filters') })
      clear.addEventListener('click', function () { setFilter(emptyFilter()) })

      var list = el('div', { class: 'sx-columns__list' })
      refs.columnRows = getColumns().map(function (c) {
        var box = el('input', { type: 'checkbox' })
        box.addEventListener('change', function () { toggleColumn(c.id) })
        var left = el('button', { type: 'button', 'aria-label': 'Move ' + c.label + ' left', text: '◀' })
        left.addEventListener('click', function () { moveColumnBy(c.id, -1) })
        var right = el('button', { type: 'button', 'aria-label': 'Move ' + c.label + ' right', text: '▶' })
        right.addEventListener('click', function () { moveColumnBy(c.id, 1) })
        list.appendChild(el('label', {}, [box, txt(' ' + c.label), left, right]))
        return { id: c.id, box: box, left: left, right: right }
      })
      var details = el('details', { class: 'sx-columns' }, [el('summary', { text: AdminT('Columns') }), list])

      refs.filter = { search: search, type: typeSel, severity: severitySel, indexable: indexableSel, clear: clear }
      return el('div', { class: 'sx-filters' }, [search, typeSel, severitySel, indexableSel, clear, details])
    }

    function syncFilterControls() {
      var f = refs.filter
      f.search.value = filter.search
      f.type.value = filter.type
      f.severity.value = filter.severity
      f.indexable.value = filter.indexable
      f.clear.hidden = !(filter.issue || filter.search || filter.type !== 'all' || filter.severity !== 'all' || filter.indexable !== 'all')
    }

    function syncColumnRows() {
      refs.columnRows.forEach(function (entry) {
        var index = columnIds.indexOf(entry.id)
        var on = index !== -1
        entry.box.checked = on
        entry.left.hidden = !on
        entry.right.hidden = !on
        entry.left.disabled = index === 0
        entry.right.disabled = index === columnIds.length - 1
      })
    }

    function buildBulk() {
      var count = el('span', {})
      var exportBtn = el('button', { type: 'button' })
      exportBtn.addEventListener('click', download)
      var noindexBtn = el('button', { type: 'button', text: AdminT('Mark noindex') })
      noindexBtn.addEventListener('click', function () { bulk('noindex') })
      var redirectInput = el('input', {
        type: 'text',
        placeholder: AdminT('Redirect to / or https://...'),
        'aria-label': AdminT('Redirect the selected addresses to')
      })
      redirectInput.value = redirectTo
      redirectInput.addEventListener('input', function () {
        redirectTo = redirectInput.value
        syncBulk()
      })
      var redirectBtn = el('button', { type: 'button', text: AdminT('Add 301 redirects') })
      redirectBtn.addEventListener('click', function () { bulk('redirect') })
      var noticeNode = el('span', { role: 'status' })
      var node = el('div', { class: 'sx-bulk' }, [count, exportBtn, noindexBtn, redirectInput, redirectBtn, noticeNode])
      return {
        node: node,
        count: count,
        exportBtn: exportBtn,
        noindexBtn: noindexBtn,
        redirectInput: redirectInput,
        redirectBtn: redirectBtn,
        notice: noticeNode
      }
    }

    function syncBulk() {
      if (!refs || !refs.bulk) return
      var b = refs.bulk
      b.count.textContent = selectedRows.length + ' selected of ' + visible.length
      b.exportBtn.textContent = selectedRows.length > 0 ? AdminT('Export CSV (selected)') : AdminT('Export CSV')
      b.noindexBtn.disabled = selectedRows.length === 0
      b.redirectBtn.disabled = selectedRows.length === 0 || !redirectTo.trim()
      b.notice.textContent = notice || ''
    }

    function bulk(action) {
      notice = null
      syncBulk()
      if (action === 'noindex') {
        var rows = selectedRows
          .filter(function (r) { return r.collection && r.docId })
          .map(function (r) { return { collection: r.collection, id: r.docId } })
        if (rows.length === 0) {
          notice = AdminT('None of the selected rows is a page, post, product or event that can be changed here.')
          syncBulk()
          return
        }
        post({ action: 'noindex', rows: rows }).then(function (body) {
          var results = body.results
          var okCount = results.filter(function (r) { return r.ok }).length
          notice = 'Marked ' + okCount + ' of ' + results.length + ' as noindex. Run the crawl again to see the change.'
        }).catch(function (err) {
          notice = msgOf(err, AdminT('The action failed.'))
        }).then(function () { syncBulk() })
      } else {
        post({ action: 'redirect', to: redirectTo, rows: selectedRows.map(function (r) { return { from: r.path } }) }).then(function (body) {
          var results = body.results
          var okCount = results.filter(function (r) { return r.ok }).length
          notice = 'Added ' + okCount + ' of ' + results.length + ' redirects.'
        }).catch(function (err) {
          notice = msgOf(err, AdminT('The action failed.'))
        }).then(function () { syncBulk() })
      }
    }

    function download() {
      var csv = toCsv(selectedRows.length > 0 ? selectedRows : visible, columnIds, issueIndex)
      var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      var link = document.createElement('a')
      link.href = url
      link.download = 'site-audit.csv'
      link.click()
      URL.revokeObjectURL(url)
    }

    function headerCell(c) {
      var sorted = sort.id === c.id
      var th = el('th', {
        scope: 'col',
        draggable: 'true',
        'aria-sort': sorted ? (sort.desc ? 'descending' : 'ascending') : 'none'
      })
      th.addEventListener('dragstart', function (event) {
        event.dataTransfer.setData('text/plain', c.id)
      })
      th.addEventListener('dragover', function (event) {
        event.preventDefault()
      })
      th.addEventListener('drop', function (event) {
        event.preventDefault()
        var from = event.dataTransfer.getData('text/plain')
        if (contains(columnIds, from) && from !== c.id) {
          columnIds = moveColumn(columnIds, from, columnIds.indexOf(c.id))
          renderResults()
        }
      })
      var arrow = sorted ? (sort.desc ? ' ▼' : ' ▲') : ''
      var button = el('button', { type: 'button', text: c.label + arrow })
      button.addEventListener('click', function () {
        sort = { id: c.id, desc: sort.id === c.id ? !sort.desc : c.numeric === true }
        renderResults()
      })
      th.appendChild(button)
      return th
    }

    function rowFor(shown) {
      return function (row) {
        var box = el('input', { type: 'checkbox', 'aria-label': 'Select ' + row.path })
        box.checked = !!selected[row.id]
        box.addEventListener('change', function () {
          if (box.checked) selected[row.id] = true
          else delete selected[row.id]
          renderResults()
        })
        var cells = [el('td', {}, [box])]
        shown.forEach(function (c) {
          var value = c.value(row)
          var attrs = { text: value === null ? '' : String(value) }
          if (c.numeric) attrs.class = 'sx-num'
          cells.push(el('td', attrs, []))
        })
        var openBtn = el('button', { type: 'button', text: AdminT('Details') })
        openBtn.addEventListener('click', function () {
          detail = row
          renderResults()
        })
        cells.push(el('td', {}, [openBtn]))
        var attrs = {}
        if (detail && detail.id === row.id) attrs.class = 'sx-row--open'
        return el('tr', attrs, cells)
      }
    }

    function renderTable() {
      var split = refs.split
      split.textContent = ''
      var shown = columnIds.map(function (id) { return findColumn(id) }).filter(function (c) { return Boolean(c) })

      var selectAll = el('input', { type: 'checkbox', 'aria-label': AdminT('Select all shown') })
      selectAll.checked = visible.length > 0 && selectedRows.length === visible.length
      selectAll.addEventListener('change', function () {
        selected = {}
        if (selectAll.checked) visible.forEach(function (r) { selected[r.id] = true })
        renderResults()
      })

      var headRow = el('tr', {}, [el('th', { scope: 'col' }, [selectAll])])
      shown.forEach(function (c) { headRow.appendChild(headerCell(c)) })
      headRow.appendChild(el('th', { scope: 'col', text: AdminT('Open') }))
      var thead = el('thead', {}, [headRow])
      var tbody = el('tbody', {}, visible.map(rowFor(shown)))
      var table = el('table', { class: 'sx-table' }, [thead, tbody])
      var wrap = el('div', { class: 'sx-tablewrap' }, [table])
      if (visible.length === 0) wrap.appendChild(el('p', { class: 'sx-muted', text: AdminT('No pages match these filters.') }))
      split.appendChild(wrap)
      if (detail) split.appendChild(buildDetail(detail))
    }

    // The list screen of a collection, from the admin menu (the same place the server-side route puts it).
    function listPathFor(slug) {
      var groups = (api.shell && api.shell.groups) || []
      for (var g = 0; g < groups.length; g++) {
        var entities = groups[g].entities || []
        for (var e = 0; e < entities.length; e++) {
          var href = entities[e].href
          if (href && endsWith(href, '/' + slug)) return href
        }
      }
      return ADMIN_ROOT + '/other/' + slug
    }

    function buildDetail(row) {
      var idx = indexabilityOf(row)
      var href = row.collection && row.docId ? listPathFor(row.collection) + '/' + row.docId : null
      var close = el('button', { type: 'button', text: AdminT('Close') })
      close.addEventListener('click', function () {
        detail = null
        renderResults()
      })
      var aside = el('aside', { class: 'sx-detail', 'aria-label': 'Details for ' + row.path }, [
        el('div', { class: 'sx-detail__head' }, [el('h3', { text: row.path }), close])
      ])
      if (href) aside.appendChild(el('p', {}, [el('a', { href: href, text: AdminT('Open in the editor') })]))

      var dl = el('dl', { class: 'sx-detail__values' })
      getColumns().forEach(function (c) {
        var value = c.value(row)
        if (value === null || value === '') return
        dl.appendChild(el('dt', { text: c.label }))
        dl.appendChild(el('dd', { text: String(value) }))
      })
      if (!idx.indexable) {
        dl.appendChild(el('dt', { text: AdminT('Why not indexable') }))
        dl.appendChild(el('dd', { text: idx.reason }))
      }
      aside.appendChild(dl)

      aside.appendChild(el('h4', { text: 'Checks failed (' + row.issues.length + ')' }))
      if (row.issues.length === 0) {
        aside.appendChild(el('p', { text: AdminT('None. This page passes every check.') }))
      } else {
        var list = el('ul', { class: 'sx-issues' })
        row.issues.forEach(function (id) {
          var def = issueIndex[id]
          var sev = def && def.severity ? def.severity : 'notice'
          var kind = def && def.kind ? def.kind : 'seo'
          list.appendChild(el('li', {}, [
            el('span', { class: 'sx-chip sx-chip--' + sev, text: severityLabel(sev) }),
            txt(' '),
            el('span', { class: 'sx-chip sx-chip--kind', text: kindLabel(kind) }),
            txt(' '),
            el('strong', { text: def && def.label ? def.label : id }),
            el('div', { class: 'sx-hint', text: def && def.hint ? def.hint : '' })
          ]))
        })
        aside.appendChild(list)
      }
      return aside
    }

    function buildTiles(run, previous) {
      var health = orFallback(run.health, 0)
      var healthTone = health >= 90 ? 'good' : health >= 60 ? 'warning' : 'error'
      return el('div', { class: 'sx-tiles' }, [
        tile(AdminT('Site health'), health + '%', deltaText(health, previous ? previous.health : null), healthTone),
        tile(AdminT('Errors'), run.errors, deltaText(run.errors, previous ? previous.errors : null), 'error'),
        tile(AdminT('Warnings'), run.warnings, deltaText(run.warnings, previous ? previous.warnings : null), 'warning'),
        tile(AdminT('Notices'), run.notices, deltaText(run.notices, previous ? previous.notices : null), 'notice'),
        tile(AdminT('Pages crawled'), run.total, deltaText(run.total, previous ? previous.total : null), '')
      ])
    }

    function tile(label, value, delta, tone) {
      var kids = [
        el('div', { class: 'sx-tile__value', text: String(value) }),
        el('div', { class: 'sx-tile__label', text: label })
      ]
      if (delta) kids.push(el('div', { class: 'sx-tile__delta', text: delta + ' since the last crawl' }))
      return el('div', { class: 'sx-tile' + (tone ? ' sx-tile--' + tone : '') }, kids)
    }

    // Builds the results of a finished run into `box`. Sets refs.cards, refs.filter, refs.columnRows, refs.bulk, refs.split.
    function buildResults(box) {
      box.appendChild(buildTiles(currentRun(), data.previous || null))
      box.appendChild(el('h3', { class: 'sx-h', text: AdminT('Issues found (click one to filter the table)') }))
      refs.cards = el('div', { class: 'sx-cards' })
      box.appendChild(refs.cards)
      box.appendChild(buildFilters())
      refs.bulk = buildBulk()
      box.appendChild(refs.bulk.node)
      refs.split = el('div', { class: 'sx-split' })
      box.appendChild(refs.split)
    }

    function renderBar() {
      if (!refs) return
      var bar = refs.bar
      bar.textContent = ''
      var run = currentRun()
      var button = el('button', {
        type: 'button',
        class: 'btn',
        text: progress ? AdminT('Crawling...') : run ? AdminT('Crawl again') : AdminT('Run the first crawl')
      })
      button.disabled = progress !== null
      button.addEventListener('click', function () { start() })

      var select = el('select', {})
      ;[['off', AdminT('Off')], ['daily', AdminT('Every day')], ['weekly', AdminT('Every week')]].forEach(function (choice) {
        select.appendChild(el('option', { value: choice[0], text: choice[1] }))
      })
      select.value = data ? orFallback(data.schedule, 'off') : 'off'
      select.addEventListener('change', function () { saveSchedule(select) })
      var label = el('label', {}, [
        el('span', { class: 'sx-muted' }, [txt(AdminT('Scheduled crawl')), txt(' ')]),
        select
      ])
      bar.appendChild(button)
      bar.appendChild(label)

      if (progress) {
        bar.appendChild(el('span', { role: 'status', text: 'Checked ' + progress.done + ' of ' + progress.total + ' pages...' }))
      }
      if (run && run.finishedAt && !progress) {
        bar.appendChild(el('span', {
          class: 'sx-muted',
          text: 'Last crawl ' + new Date(run.finishedAt).toLocaleString() + ' (' + (run.source === 'schedule' ? AdminT('scheduled') : AdminT('manual')) + ')'
        }))
      }
    }

    function saveSchedule(select) {
      var chosen = select.value
      post({ action: 'schedule', schedule: chosen }).then(function () {
        if (data) data.schedule = chosen
      }).catch(function (err) {
        error = msgOf(err, AdminT('Could not save.'))
        renderStatus()
        select.value = data ? orFallback(data.schedule, 'off') : 'off'
      })
    }

    function renderStatus() {
      if (!refs) return
      var box = refs.status
      box.textContent = ''
      if (error) box.appendChild(el('p', { class: 'sx-error', role: 'alert', text: error }))
      if (!data && !error) box.appendChild(el('p', { class: 'sx-muted', text: AdminT('Loading...') }))
    }

    function start() {
      error = null
      notice = null
      renderStatus()
      syncBulk()
      post({ action: 'start' }).then(function (body) {
        progress = { done: 0, total: body.total }
        renderBar()
        crawl(body.runId)
      }).catch(function (err) {
        error = msgOf(err, AdminT('Could not start the crawl.'))
        renderStatus()
      })
    }

    // Steps the crawl until the server reports it finished (or the guard runs out).
    function stepFrom(runId, guard) {
      if (guard >= STEP_GUARD) return Promise.resolve()
      return post({ action: 'step', runId: runId }).then(function (step) {
        progress = { done: step.done, total: step.total }
        renderBar()
        if (step.finished) return null
        return stepFrom(runId, guard + 1)
      })
    }

    function crawl(runId) {
      running = true
      stepFrom(runId, 0).catch(function (err) {
        error = msgOf(err, AdminT('The crawl stopped.'))
        renderStatus()
      }).then(function () {
        running = false
        progress = null
        renderBar()
        return load()
      })
    }

    function load() {
      return api.api(CRAWL_URL).then(function (res) {
        if (res.status === 401) {
          denied = true
          render()
          return
        }
        if (!res.ok) throw new Error(AdminT('Could not load the site audit.'))
        data = res.body
        issueIndex = {}
        ;(data.issues || []).forEach(function (def) { issueIndex[def.id] = def })
        render()
        var run = currentRun()
        // A crawl left running (the tab was closed) carries on from where it stopped.
        if (run && run.status === 'running' && !running) crawl(run.id)
      }).catch(function (err) {
        error = msgOf(err, AdminT('Could not load the site audit.'))
        renderStatus()
      })
    }

    function render() {
      holder.textContent = ''
      refs = null
      if (denied) return

      var bodyId = 'seo-site-audit-body'
      var chevron = el('span', { class: 'ec-card__chevron', 'aria-hidden': 'true', text: cardOpen ? '▾' : '▸' })
      var titleSpan = el('span', { class: 'ec-card__title', text: AdminT('Site audit') })
      var toggle = el('button', {
        type: 'button',
        class: 'ec-card__toggle',
        'aria-expanded': String(cardOpen),
        'aria-controls': bodyId
      }, [chevron, titleSpan])
      toggle.addEventListener('click', function () {
        cardOpen = !cardOpen
        render()
      })
      var body = el('div', { id: bodyId, class: 'ec-card__body' })
      body.hidden = !cardOpen
      var section = el('section', {
        class: 'ec-card ' + (cardOpen ? 'ec-card--open' : 'ec-card--closed') + ' sx',
        id: 'seo-site-audit'
      }, [el('h2', { class: 'ec-card__heading' }, [toggle]), body])
      section.setAttribute('data-collapse-id', 'seo-site-audit')
      holder.appendChild(section)

      var bar = el('div', { class: 'sx-bar' })
      var status = el('div', {})
      var results = el('div', {})
      body.appendChild(el('p', {
        class: 'sx-muted',
        text: AdminT("Crawls this site's own pages (the sitemap and every published page) and checks each for core on-page, technical and accessibility problems. It does not show Search Console data such as impressions, clicks or rankings.")
      }))
      body.appendChild(bar)
      body.appendChild(status)
      body.appendChild(results)

      refs = { bar: bar, status: status }
      renderBar()
      renderStatus()
      var run = currentRun()
      if (run && run.status === 'done') buildResults(results)
      renderResults()
    }

    render()
    load()
  }
})()
