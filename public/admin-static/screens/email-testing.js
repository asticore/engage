/* Email testing screen, static version. Same routes, wording and busy states as the server-rendered screen.
   Settings come from /api/admin-email-testing-settings; the tests from /api/admin-email-test-run and /api/internal-sms-test. */
(function () {
  'use strict'

  var SETTINGS_URL = '/api/admin-email-testing-settings'
  var TEST_URL = '/api/admin-email-test-run'
  var SMS_URL = '/api/internal-sms-test'
  var PREFS_URL = '/api/admin-edit-prefs'

  // Read when used, after the person's language file has loaded.
  var LEVEL_TEXT = {
    get good() { return AdminT('Good') },
    get 'needs-work'() { return AdminT('Needs work') },
    get missing() { return AdminT('Missing') },
    get info() { return AdminT('For information') },
  }
  var LEVEL_CLASS = { good: 'et-badge et-badge--good', 'needs-work': 'et-badge et-badge--missing', missing: 'et-badge et-badge--missing', info: 'et-badge' }

  // Open cards, shared by every card on this page. Cards start folded, as on the server screen. The saved set
  // comes from /api/admin-edit-prefs. If that read fails, cards still open and fold here, but nothing is saved.
  var openIds = {}
  var prefsReady = false
  var painters = []

  function td(content) {
    var cell = document.createElement('td')
    if (typeof content === 'string') cell.textContent = content
    else if (content) cell.appendChild(content)
    return cell
  }

  function dash(api) { return api.el('span', { class: 'et-muted', text: '-' }) }

  function table(api, headers, rows) {
    var el = api.el
    return el('table', { class: 'et-table' }, [
      el('thead', {}, [el('tr', {}, headers.map(function (h) { return el('th', { scope: 'col', text: h }) }))]),
      el('tbody', {}, rows),
    ])
  }

  function collapsible(api, id, title, nodes) {
    var el = api.el
    var bodyId = 'et-body-' + id
    var chevron = el('span', { class: 'et-card__chevron', 'aria-hidden': 'true', text: '▸' })
    var toggle = el('button', { type: 'button', class: 'et-card__toggle', 'aria-controls': bodyId, 'aria-expanded': 'false' }, [
      chevron,
      el('span', { class: 'et-card__title', text: title }),
    ])
    var body = el('div', { class: 'et-card__body', id: bodyId, hidden: true }, nodes)
    function paint(open) {
      body.hidden = !open
      toggle.setAttribute('aria-expanded', String(open))
      chevron.textContent = open ? '▾' : '▸'
    }
    painters.push(function () { paint(Boolean(openIds[id])) })
    paint(Boolean(openIds[id]))
    toggle.addEventListener('click', function () {
      var open = body.hidden
      paint(open)
      if (open) openIds[id] = true
      else delete openIds[id]
      if (prefsReady) {
        api.api(PREFS_URL, { json: open ? { set: [id] } : { unset: [id] } }).catch(function () { /* saving is best effort */ })
      }
    })
    return el('section', { class: 'et-card', 'data-collapse-id': id }, [
      el('h2', { class: 'et-card__heading' }, [toggle]),
      body,
    ])
  }

  function connectionHeadline(summary) {
    if (summary.emailConnected && summary.defaultLabel) return 'Email is connected. Sending through ' + summary.defaultLabel + '.'
    if (summary.defaultLabel) return summary.defaultLabel + ' is chosen as the default, but it is not fully connected yet.'
    return AdminT('No email provider is connected yet. Connect one on the Integrations page.')
  }

  function connectionCard(api, adminRoot, summary) {
    var el = api.el
    var rows = (summary.providers || []).map(function (provider) {
      var status = el('span', {
        class: provider.connected ? 'et-badge et-badge--good' : 'et-badge et-badge--missing',
        text: provider.connected ? AdminT('Connected') : AdminT('Not connected'),
      })
      var statusCell = td(status)
      if (!provider.connected && provider.missing && provider.missing.length > 0) {
        statusCell.appendChild(el('span', { class: 'et-muted', text: ' Missing: ' + provider.missing.join(', ') }))
      }
      var role = provider.isDefault ? AdminT('Default') : provider.isFallback ? AdminT('Fallback') : null
      return el('tr', {}, [td(provider.label), statusCell, td(role ? role : dash(api))])
    })
    var note = el('p', { class: 'et-muted' }, [
      document.createTextNode(AdminT('Keys are never shown here. To add or change one, open the Integrations page:') + ' '),
      el('a', { href: adminRoot + '/settings/site#integrations', text: AdminT('Integrations') }),
      document.createTextNode('.'),
    ])
    return collapsible(api, 'email-testing-connections', AdminT('Is email connected?'), [
      el('p', { class: 'et-headline', text: connectionHeadline(summary) }),
      table(api, [AdminT('Provider'), AdminT('Status'), AdminT('Role')], rows),
      note,
    ])
  }

  function sendCard(api, s) {
    var el = api.el
    var templates = s.templates || []
    var busy = null
    var buttons = {}

    var select = el('select', { class: 'et-input' })
    templates.forEach(function (item) { select.appendChild(el('option', { value: item.key, text: item.label })) })
    var toInput = el('input', { class: 'et-input', type: 'email' })
    toInput.value = s.testRecipient || s.adminEmail || ''

    var notice = el('div')
    var results = el('div')

    function setNotice(value) {
      notice.textContent = ''
      if (value) notice.appendChild(el('p', { class: 'et-notice', role: 'status', text: value }))
    }
    function setRows(rows) {
      results.textContent = ''
      if (rows && rows.length) results.appendChild(resultTable(rows))
    }
    function resultTable(rows) {
      return table(api, [AdminT('Email'), AdminT('Result'), AdminT('Provider'), AdminT('Details')], rows.map(function (row) {
        var sent = Boolean(row.ok)
        return el('tr', {}, [
          td(row.label),
          td(el('span', { class: sent ? 'et-badge et-badge--good' : 'et-badge et-badge--missing', text: sent ? AdminT('Sent') : AdminT('Not sent') })),
          td(row.provider ? row.provider : dash(api)),
          td(sent ? el('span', { class: 'et-muted', text: AdminT('Check the inbox') }) : row.error || row.reason || AdminT('Unknown reason')),
        ])
      }))
    }
    function refresh() {
      buttons.one.disabled = busy !== null || !toInput.value
      buttons.all.disabled = busy !== null || !toInput.value
      if (buttons.text) buttons.text.disabled = busy !== null
    }
    function setBusy(which) {
      busy = which
      buttons.one.textContent = which === 'one' ? AdminT('Sending...') : AdminT('Send this test')
      buttons.all.textContent = which === 'all' ? AdminT('Sending all...') : AdminT('Send all templates')
      if (buttons.text) buttons.text.textContent = which === 'text' ? AdminT('Sending...') : AdminT('Send test text')
      refresh()
    }
    function failure(body, fallback) {
      return (body && body.error) || fallback
    }
    function thrown(error, fallback) {
      return (error && error.message) || fallback
    }
    var TEST_FAIL = AdminT('The test could not be run. Are you still signed in as an admin?')

    function sendOne() {
      setBusy('one')
      setNotice('')
      api.api(TEST_URL, { json: { action: 'send-one', key: select.value, to: toInput.value } })
        .then(function (r) {
          if (r.ok) {
            setRows([r.body.row])
            setNotice('Test sent to ' + r.body.to + '.')
          } else {
            setRows([])
            setNotice(failure(r.body, TEST_FAIL))
          }
        })
        .catch(function (error) { setRows([]); setNotice(thrown(error, AdminT('The test could not be run.'))) })
        .then(function () { setBusy(null) })
    }

    function sendAll() {
      setBusy('all')
      setNotice('')
      api.api(TEST_URL, { json: { action: 'send-all', to: toInput.value } })
        .then(function (r) {
          if (r.ok) {
            var rows = r.body.rows || []
            var sent = rows.filter(function (row) { return row.ok }).length
            setRows(rows)
            setNotice(sent + ' of ' + rows.length + ' tests sent to ' + r.body.to + '.')
          } else {
            setRows([])
            setNotice(failure(r.body, TEST_FAIL))
          }
        })
        .catch(function (error) { setRows([]); setNotice(thrown(error, AdminT('The test could not be run.'))) })
        .then(function () { setBusy(null) })
    }

    function sendText() {
      setBusy('text')
      setNotice('')
      api.api(SMS_URL, { json: {} })
        .then(function (r) {
          setNotice(r.ok ? (r.body.message || AdminT('Test text sent.')) : failure(r.body, AdminT('The text message could not be sent.')))
        })
        .catch(function (error) { setNotice(thrown(error, AdminT('The text message could not be sent.'))) })
        .then(function () { setBusy(null) })
    }

    buttons.one = el('button', { type: 'button', class: 'et-button', text: AdminT('Send this test') })
    buttons.one.addEventListener('click', sendOne)
    buttons.all = el('button', { type: 'button', class: 'et-button et-button--secondary', text: AdminT('Send all templates') })
    buttons.all.addEventListener('click', sendAll)
    toInput.addEventListener('input', refresh)

    var nodes = [
      el('div', { class: 'et-form' }, [
        el('label', { class: 'et-field' }, [el('span', { class: 'et-label', text: AdminT('Email to test') }), select]),
        el('label', { class: 'et-field' }, [
          el('span', { class: 'et-label', text: AdminT('Send tests to') }),
          toInput,
          el('span', { class: 'et-muted', text: AdminT('Your own address or the test recipient. Other addresses are refused.') }),
        ]),
        el('div', { class: 'et-actions' }, [buttons.one, buttons.all]),
      ]),
      notice,
      results,
    ]

    if (s.smsConnected) {
      buttons.text = el('button', { type: 'button', class: 'et-button et-button--secondary', text: AdminT('Send test text') })
      buttons.text.addEventListener('click', sendText)
      nodes.push(el('div', { class: 'et-sms-row' }, [
        el('p', { class: 'et-muted', text: 'Text messages are connected through ' + (s.smsLabel || AdminT('your provider')) + '.' }),
        buttons.text,
      ]))
    }

    refresh()
    return collapsible(api, 'email-testing-send', AdminT('Send a test'), nodes)
  }

  function domainCard(api, fromEmail) {
    var el = api.el
    var busy = false
    var status = el('p', {
      class: 'et-muted',
      text: fromEmail
        ? 'Checking the domain of ' + fromEmail + '.'
        : AdminT('No From address is set yet. Add one under Sender and testing.'),
    })
    var button = el('button', { type: 'button', class: 'et-button', text: AdminT('Check domain') })
    var notice = el('div')
    var result = el('div')

    function setNotice(value) {
      notice.textContent = ''
      if (value) notice.appendChild(el('p', { class: 'et-notice', role: 'status', text: value }))
    }
    function refresh() {
      button.disabled = busy || !fromEmail
      button.textContent = busy ? AdminT('Checking...') : AdminT('Check domain')
    }
    function renderReport(report) {
      result.textContent = ''
      var domain = report.domain
      var headline = report.lookupError
        ? 'The check for ' + domain + ' did not finish.'
        : report.overall === 'good'
          ? domain + ' has SPF and DMARC records.'
          : domain + ' needs attention before mail is reliably delivered.'
      var checks = [report.spf, report.dmarc, report.dkim].map(function (check) {
        return el('tr', {}, [
          td(check.label),
          td(el('span', { class: LEVEL_CLASS[check.level] || 'et-badge', text: LEVEL_TEXT[check.level] || '' })),
          td(check.message),
        ])
      })
      result.appendChild(el('p', { class: 'et-headline', text: headline }))
      result.appendChild(table(api, [AdminT('Record'), AdminT('Result'), AdminT('What to do')], checks))
      result.appendChild(el('p', { class: 'et-muted', text: AdminT('MX records are not needed for sending, so they are not checked.') }))
    }

    button.addEventListener('click', function () {
      busy = true
      refresh()
      setNotice('')
      api.api(TEST_URL, { json: { action: 'dns' } })
        .then(function (r) {
          if (r.ok) {
            renderReport(r.body.report)
            if (r.body.report.lookupError) setNotice(r.body.report.lookupError)
          } else {
            result.textContent = ''
            setNotice(failure(r.body, AdminT('The test could not be run. Are you still signed in as an admin?')))
          }
        })
        .catch(function (error) { result.textContent = ''; setNotice(thrown(error, AdminT('The test could not be run.'))) })
        .then(function () { busy = false; refresh() })
    })

    function failure(body, fallback) { return (body && body.error) || fallback }
    function thrown(error, fallback) { return (error && error.message) || fallback }

    refresh()
    return collapsible(api, 'email-testing-domain', AdminT('Is the sending domain set up?'), [
      status,
      el('div', { class: 'et-actions' }, [button]),
      notice,
      result,
    ])
  }

  document.addEventListener('admin-static-ready', function () {
    var api = window.AdminStatic
    var el = api.el
    var main = api.main
    main.textContent = ''
    if (!api.shell.screens.emailTesting) {
      main.appendChild(el('h1', { text: AdminT('Email testing') }))
      main.appendChild(el('p', { class: 'as-muted', text: AdminT('You do not have permission to open this screen.') }))
      return
    }
    var adminRoot = api.shell.adminRoot || '/admin'

    // The saved open cards. Painted again once they arrive, so the page can draw before this read returns.
    api.api(PREFS_URL).then(function (r) {
      if (!r.ok || !r.body || !Array.isArray(r.body.open)) return
      r.body.open.forEach(function (id) { openIds[id] = true })
      prefsReady = true
      painters.forEach(function (paint) { paint() })
    }).catch(function () { /* cards stay folded and nothing is saved */ })

    main.appendChild(el('p', { class: 'as-muted', text: AdminT('Loading...') }))
    api.api(SETTINGS_URL).then(function (r) {
      main.textContent = ''
      if (!r.ok) {
        main.appendChild(el('h1', { text: AdminT('Email testing') }))
        main.appendChild(el('p', {
          class: 'as-muted',
          text: r.status === 403 ? AdminT('You do not have permission to open this screen.') : AdminT('Could not load. Check the connection and reload.'),
        }))
        return
      }
      var s = r.body
      var page = el('div', { class: 'et-page' }, [
        el('header', { class: 'et-header' }, [
          el('h1', { class: 'et-title', text: AdminT('Email testing') }),
          el('p', {
            class: 'et-intro',
            text: AdminT('Check that email is connected, send a test copy of each automatic email, and check that your sending domain is set up. Tests only go to your own address or the test recipient.'),
          }),
          el('p', { class: 'et-muted' }, [el('a', { href: adminRoot + '/settings/communication', text: AdminT('Back to Communication') })]),
        ]),
        connectionCard(api, adminRoot, s.summary || { providers: [] }),
        sendCard(api, s),
        domainCard(api, s.fromEmail),
      ])
      main.appendChild(page)
    }).catch(function () {
      main.textContent = ''
      main.appendChild(el('h1', { text: AdminT('Email testing') }))
      main.appendChild(el('p', { class: 'as-muted', text: AdminT('Could not load. Check the connection and reload.') }))
    })
  })
})()
