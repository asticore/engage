/* Broken links panel for the SEO audit screen, static version. Port of BrokenLinksPanel.tsx.
   Checks every link in the published content in batches (POST /api/admin-seo-links), lists the broken ones with
   the pages that hold them, and adds a 301 redirect for a broken internal link (POST /api/admin-seo-links).
   The main screen calls window.SeoAuditPanels.links(api, holder). This file adds no event listeners of its own. */
(function () {
  'use strict'

  var LINKS_URL = '/api/admin-seo-links'

  window.SeoAuditPanels = window.SeoAuditPanels || {}

  // Same logic as summariseLinks in src/features/seo/linkCheckSummary.ts.
  function summariseLinks(results) {
    return {
      checked: results.length,
      broken: results.filter(function (r) { return r.verdict === 'broken' }).length,
      redirects: results.filter(function (r) { return r.verdict === 'redirect' }).length,
      unknown: results.filter(function (r) { return r.verdict === 'unknown' || r.verdict === 'blocked' }).length,
    }
  }

  // Same as the React nullish-coalescing operator: only null and undefined use the fallback.
  function orFallback(value, fallback) {
    return value === undefined || value === null ? fallback : value
  }

  window.SeoAuditPanels.links = function (api, holder) {
    var el = api.el
    var rows = null
    var busy = false
    var progress = ''
    var message = ''
    var fixes = {}

    // Checks batches one after another, starting at index i, and shows progress before each batch.
    function checkFrom(all, batchSize, i) {
      if (i >= all.length) return Promise.resolve()
      progress = 'Checked ' + Math.min(i, all.length) + ' of ' + all.length
      var batch = all.slice(i, i + batchSize)
      return api.api(LINKS_URL, { json: { urls: batch.map(function (b) { return b.href }) } }).then(function (r) {
        if (!r.ok) throw new Error('check')
        var results = r.body.results
        results.forEach(function (result, k) { all[i + k].result = result })
        rows = all.slice()
        render()
        return checkFrom(all, batchSize, i + batchSize)
      })
    }

    function run() {
      var all = []
      busy = true
      message = ''
      render()
      api.api(LINKS_URL, { cache: 'no-store' }).then(function (res) {
        if (!res.ok) throw new Error('load')
        var data = res.body
        all = data.links.map(function (l) {
          var copy = {}
          Object.keys(l).forEach(function (key) { copy[key] = l[key] })
          return copy
        })
        rows = all.slice()
        render()
        return checkFrom(all, data.batchSize, 0)
      }).then(function () {
        progress = 'Checked ' + all.length + ' of ' + all.length
      }).catch(function () {
        message = AdminT('The check could not finish. Try again.')
      }).then(function () {
        busy = false
        render()
      })
    }

    function addRedirect(row) {
      var toPath = String(orFallback(fixes[row.href], '')).trim()
      api.api(LINKS_URL, { json: { fromPath: row.href, toPath: toPath } }).then(function (res) {
        var data = res.body || {}
        message = res.ok
          ? 'Redirect added from ' + row.href + '.'
          : orFallback(data.error, AdminT('The redirect could not be added.'))
        render()
      })
    }

    function buildFixCell(row) {
      if (!row.internal) return el('td', { text: AdminT('Edit the page to change or remove the link.') })
      var input = el('input', { type: 'text', placeholder: AdminT('/new-page') })
      input.value = orFallback(fixes[row.href], '')
      var addButton = el('button', { type: 'button', text: AdminT('Add redirect') })
      addButton.disabled = String(orFallback(fixes[row.href], '')).trim() === ''
      // Typing only updates the stored value and the button, so the input keeps focus.
      input.addEventListener('input', function () {
        fixes[row.href] = input.value
        addButton.disabled = input.value.trim() === ''
      })
      addButton.addEventListener('click', function () { addRedirect(row) })
      var label = el('label', {}, [document.createTextNode(AdminT('New address') + ' '), input])
      return el('td', {}, [label, addButton])
    }

    function buildRow(row) {
      return el('tr', {}, [
        el('td', { text: row.href }),
        el('td', { text: String(orFallback(row.result.status, '')) }),
        el('td', { text: row.sources.map(function (s) { return s.title }).join(', ') }),
        buildFixCell(row),
      ])
    }

    function buildBrokenTable(broken) {
      var head = el('thead', {}, [el('tr', {}, [
        el('th', { scope: 'col', text: AdminT('Link') }),
        el('th', { scope: 'col', text: AdminT('Result') }),
        el('th', { scope: 'col', text: AdminT('Found on') }),
        el('th', { scope: 'col', text: AdminT('Fix') }),
      ])])
      var body = el('tbody', {}, broken.map(buildRow))
      return el('table', { class: 'sa-table' }, [head, body])
    }

    function buildUnsure(unsure) {
      var items = el('ul', {}, unsure.map(function (r) {
        return el('li', { text: r.href + ' (' + (r.result.status || AdminT('no answer')) + ')' })
      }))
      return el('details', {}, [el('summary', { text: unsure.length + ' unsure' }), items])
    }

    function render() {
      holder.textContent = ''

      var all = rows || []
      var results = all.filter(function (r) { return r.result }).map(function (r) { return r.result })
      var summary = summariseLinks(results)
      var broken = all.filter(function (r) { return r.result && r.result.verdict === 'broken' })
      var unsure = all.filter(function (r) { return r.result && (r.result.verdict === 'unknown' || r.result.verdict === 'blocked') })

      var button = el('button', {
        type: 'button',
        text: busy ? AdminT('Checking...') : rows ? AdminT('Check again') : AdminT('Check links'),
      })
      button.disabled = busy
      button.addEventListener('click', run)
      var bar = [button]
      if (progress) bar.push(el('span', { role: 'status', text: progress }))
      if (message) bar.push(el('span', { role: 'status', text: message }))

      var children = [
        el('h2', { class: 'sa-results__heading', text: AdminT('Broken links') }),
        el('p', {
          class: 'sa-muted',
          text: AdminT('Checks every link in published pages, posts, products and events, on this site and to other sites. Links to other sites that refuse the check are listed as unsure, not broken.'),
        }),
        el('div', { class: 'sa-savebar' }, bar),
      ]
      if (rows) {
        children.push(el('p', {
          text: summary.checked + ' checked, ' + summary.broken + ' broken, ' + summary.redirects + ' redirecting, ' + summary.unknown + ' unsure.',
        }))
      }
      if (broken.length > 0) children.push(buildBrokenTable(broken))
      if (rows && !busy && broken.length === 0 && summary.checked > 0) {
        children.push(el('p', { text: AdminT('No broken links found.') }))
      }
      if (unsure.length > 0) children.push(buildUnsure(unsure))

      holder.appendChild(el('section', { class: 'sa-results', 'aria-label': AdminT('Broken links') }, children))
    }

    render()
  }
})()
