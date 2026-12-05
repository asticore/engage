/* Site health screen, static version. Reads the same JSON route as the server-rendered screen. Admin only. */
(function () {
  'use strict'

  function bytes(n) {
    if (typeof n !== 'number' || !isFinite(n)) return AdminT('Unknown')
    var units = ['B', 'KB', 'MB', 'GB']
    var i = 0
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++ }
    return (i === 0 ? String(n) : n.toFixed(1)) + ' ' + units[i]
  }

  function when(iso, zone) {
    if (!iso) return AdminT('Never')
    var at = new Date(iso)
    if (isNaN(at.getTime())) return AdminT('Unknown')
    var o = { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    try { return at.toLocaleString('en-AU', Object.assign({ timeZone: zone || 'UTC' }, o)) } catch (e) { return at.toLocaleString('en-AU', Object.assign({ timeZone: 'UTC' }, o)) }
  }

  function ago(iso, now) {
    if (!iso) return AdminT('Never')
    var at = Date.parse(iso)
    if (!isFinite(at)) return AdminT('Unknown')
    var minutes = Math.max(0, Math.round((now.getTime() - at) / 60000))
    if (minutes < 1) return AdminT('Just now')
    if (minutes < 60) return minutes + ' minute' + (minutes === 1 ? '' : 's') + ' ago'
    var hours = Math.round(minutes / 60)
    if (hours < 48) return hours + ' hour' + (hours === 1 ? '' : 's') + ' ago'
    return Math.round(hours / 24) + ' days ago'
  }

  function duration(ms) {
    if (typeof ms !== 'number' || !isFinite(ms)) return ''
    return ms < 1000 ? ' (' + Math.round(ms) + ' ms)' : ' (' + (ms / 1000).toFixed(1) + ' s)'
  }

  function yesNo(v, yes, no) { return v === null || v === undefined ? AdminT('Unknown') : v ? yes : no }

  document.addEventListener('admin-static-ready', function () {
    var api = window.AdminStatic
    var el = api.el
    var main = api.main
    main.textContent = ''
    main.appendChild(el('h1', { text: AdminT('Site health') }))
    if (!api.shell.screens.siteHealth) {
      main.appendChild(el('p', { class: 'as-muted', text: AdminT('You do not have permission to open this screen.') }))
      return
    }
    var status = el('p', { class: 'as-muted', text: AdminT('Checking...') })
    main.appendChild(status)

    function rows(pairs) {
      return el('table', { class: 'as-table' }, [el('tbody', {}, pairs.map(function (pair) {
        return el('tr', {}, [el('th', { scope: 'row', text: pair[0] }), el('td', { text: pair[1] })])
      }))])
    }
    function card(title, nodes) { return api.card(title, nodes) }

    api.api('/api/admin-site-health').then(function (r) {
      if (!r.ok || !r.body || !r.body.storage) {
        status.textContent = AdminT('Site health could not be read. Reload to try again.')
        return
      }
      var report = r.body
      var zone = report.site.timezone
      var now = new Date(report.generatedAt)
      status.textContent = 'A check of storage, the scheduled jobs, versions and the main site settings. Checked ' + when(report.generatedAt, zone) + '.'

      var warn = report.warnings.length
        ? el('ul', {}, report.warnings.map(function (w) { return el('li', { class: 'as-notice as-notice--' + 'error', text: w.text }) }))
        : el('p', { class: 'as-notice as-notice--ok', text: AdminT('Nothing needs attention.') })
      main.appendChild(card(AdminT('Things to look at'), [warn]))

      var s = report.storage
      var db = s.databaseBytes === null ? AdminT('Not available on this database') : bytes(s.databaseBytes) + ' of ' + bytes(s.databaseLimitBytes) + (s.databasePercent === null ? '' : ' (' + s.databasePercent + '%)')
      var r2 = s.r2 === null ? AdminT('Not available') : s.r2.objects + ' files, ' + bytes(s.r2.bytes) + (s.r2.sampled ? ' (first 1000 files only)' : '')
      var nodes = [rows([[AdminT('Database size'), db], [AdminT('Media bucket'), r2]]), el('h3', { text: AdminT('Largest tables by rows') })]
      nodes.push(s.topTables.length
        ? el('table', { class: 'as-table' }, [
            el('thead', {}, [el('tr', {}, [el('th', { scope: 'col', text: AdminT('Table') }), el('th', { scope: 'col', text: AdminT('Rows') })])]),
            el('tbody', {}, s.topTables.map(function (t) { return el('tr', {}, [el('td', { text: t.name }), el('td', { text: t.rows.toLocaleString('en-AU') })]) })),
          ])
        : el('p', { class: 'as-muted', text: AdminT('No tables could be counted.') }))
      if (s.tablesCapped) nodes.push(el('p', { class: 'as-muted', text: AdminT('Only the first 60 tables were counted.') }))
      main.appendChild(card(AdminT('Storage'), nodes))

      var cron = report.cron
      var jobsText = cron.neverRan ? AdminT('The scheduled jobs have never run.') : 'The scheduled jobs last ran ' + ago(cron.lastTickAt, now) + ' (' + when(cron.lastTickAt, zone) + ').'
      main.appendChild(card(AdminT('Scheduled jobs'), [
        el('p', { class: cron.stale ? 'as-notice as-notice--error' : 'as-muted', text: jobsText }),
        el('table', { class: 'as-table' }, [
          el('thead', {}, [el('tr', {}, [AdminT('Job'), AdminT('Runs'), AdminT('Last run'), AdminT('Result')].map(function (h) { return el('th', { scope: 'col', text: h }) }))]),
          el('tbody', {}, report.jobs.map(function (job) {
            var last = job.last
            var result = last === null ? '-' : last.ok === null ? AdminT('Not finished') : last.ok ? AdminT('Worked') : 'Failed: ' + (last.error || AdminT('Unknown error'))
            return el('tr', { class: job.enabled ? '' : 'as-muted' }, [
              el('td', { text: job.label }),
              el('td', { text: job.enabled ? job.schedule : AdminT('Feature off') }),
              el('td', { text: (last ? when(last.startedAt, zone) : AdminT('Never')) + (last ? duration(last.durationMs) : '') }),
              el('td', { text: result }),
            ])
          })),
        ]),
      ]))

      main.appendChild(card(AdminT('Versions'), [rows([[AdminT('App'), report.versions.app], [AdminT('Next.js'), report.versions.next], [AdminT('Runtime'), report.versions.runtime]])]))

      var site = report.site
      var email = site.emailConnected ? AdminT('Connected') + (site.emailProvider ? ' (' + site.emailProvider + ')' : '') : yesNo(site.emailConnected, AdminT('Connected'), AdminT('Not connected'))
      main.appendChild(card(AdminT('Site'), [rows([
        [AdminT('Site address'), site.url],
        [AdminT('Time zone'), site.timezone || AdminT('Unknown')],
        [AdminT('Features on'), site.featuresOn.length ? site.featuresOn.join(', ') : AdminT('None')],
        [AdminT('Email'), email],
        [AdminT('Last backup'), site.backupsOn ? when(site.lastBackupAt, zone) : AdminT('Backups are off')],
        [AdminT('Maintenance mode'), yesNo(site.maintenanceOn, AdminT('On'), AdminT('Off'))],
        [AdminT('Search engine indexing'), yesNo(site.siteIndexable, AdminT('Allowed'), AdminT('Asked not to index'))],
        [AdminT('IndexNow'), yesNo(site.indexNowOn, AdminT('On'), AdminT('Off'))],
      ])]))
    }).catch(function () { status.textContent = AdminT('Site health could not be read. Check the connection and try again.') })
  })
})()
