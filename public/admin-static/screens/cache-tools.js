/* Cache tools screen, static version. Same two JSON routes as the server-rendered screen. */
(function () {
  'use strict'
  function jsonFetch(url, options) {
    return fetch(url, Object.assign({ credentials: 'include' }, options || {})).then(function (res) {
      return res.json().catch(function () { return {} }).then(function (body) { return { ok: res.ok, body: body } })
    })
  }

  function card(api, title, nodes) {
    var el = api.el
    return el('section', { class: 'card as-card' }, [
      el('div', { class: 'card-header' }, [el('strong', { text: title })]),
      el('div', { class: 'card-body' }, nodes),
    ])
  }

  function notice(api, holder, tone, text) {
    holder.textContent = ''
    if (!text) return
    var p = api.el('p', { class: 'as-notice as-notice--' + tone, role: 'status', text: text })
    holder.appendChild(p)
  }

  document.addEventListener('admin-static-ready', function () {
    var api = window.AdminStatic
    var el = api.el
    var main = api.main
    main.textContent = ''
    main.appendChild(el('h1', { text: AdminT('Cache tools') }))
    if (!api.shell.screens.cacheTools) {
      main.appendChild(el('p', { class: 'as-muted', text: AdminT('You do not have permission to open this screen.') }))
      return
    }

    var buttons = []
    function button(label, onClick) {
      var b = el('button', { type: 'button', class: 'btn btn-outline', text: label })
      b.addEventListener('click', function () { onClick(b) })
      buttons.push(b)
      return b
    }
    function run(b, busyLabel, job) {
      var label = b.textContent
      buttons.forEach(function (x) { x.disabled = true })
      b.textContent = busyLabel
      return job().finally(function () {
        b.textContent = label
        buttons.forEach(function (x) { x.disabled = false })
      })
    }

    var clearNotice = el('div')
    var devNotice = el('div')
    var devStatus = el('p', { class: 'as-muted', text: AdminT('Development mode: not checked yet') })

    function applyDev(body) {
      var value = body.value === 'on' || body.value === 'off' ? body.value : null
      var text = value === 'on' ? AdminT('Development mode is on') : value === 'off' ? AdminT('Development mode is off') : AdminT('Development mode: not checked yet')
      if (value === 'on' && typeof body.minutesRemaining === 'number') text += ' (about ' + body.minutesRemaining + ' minutes left)'
      devStatus.textContent = text
      notice(api, devNotice, body.ok ? 'ok' : 'error', body.message || AdminT('Development mode could not be read.'))
    }
    function devFail(text) { return function () { notice(api, devNotice, 'error', text) } }

    var clearBtn = button(AdminT('Clear cache now'), function (b) {
      notice(api, clearNotice, 'ok', '')
      run(b, AdminT('Clearing...'), function () {
        return jsonFetch('/api/admin-cache-clear', { method: 'POST' }).then(function (r) {
          if (r.ok && r.body.ok) {
            var cf = r.body.cloudflare && r.body.cloudflare.ran ? ' Cloudflare was asked to clear its copies too.' : ''
            notice(api, clearNotice, 'ok', AdminT('Saved copies cleared. Visitors see the latest pages within about 10 seconds.') + cf)
          } else {
            var errors = r.body.cloudflare && r.body.cloudflare.errors ? r.body.cloudflare.errors.join(' ') : ''
            notice(api, clearNotice, 'error', [r.body.error || AdminT('The cache could not be cleared.'), errors].filter(Boolean).join(' '))
          }
        }).catch(function () { notice(api, clearNotice, 'error', AdminT('The cache could not be cleared. Check the connection and try again.')) })
      })
    })

    function devButton(label, busy, request, failText) {
      return button(label, function (b) {
        notice(api, devNotice, 'ok', '')
        run(b, busy, function () { return request().then(function (r) { applyDev(r.body) }).catch(devFail(failText)) })
      })
    }
    var checkBtn = devButton(AdminT('Check development mode'), AdminT('Checking...'), function () { return jsonFetch('/api/admin-cloudflare-dev-mode') }, AdminT('Development mode could not be read. Check the connection and try again.'))
    function setMode(value) {
      return function () {
        return jsonFetch('/api/admin-cloudflare-dev-mode', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value: value }) })
      }
    }
    var onBtn = devButton(AdminT('Turn development mode on'), AdminT('Turning on...'), setMode('on'), AdminT('Development mode could not be changed. Check the connection and try again.'))
    var offBtn = devButton(AdminT('Turn development mode off'), AdminT('Turning off...'), setMode('off'), AdminT('Development mode could not be changed. Check the connection and try again.'))

    main.appendChild(card(api, AdminT('Clear saved copies'), [
      el('p', { text: AdminT('Ignores every saved copy of your pages from now on, so the next visitor gets a freshly built page. Publishing does this automatically when page caching is on.') }),
      el('div', { class: 'as-actions' }, [clearBtn]),
      clearNotice,
    ]))
    main.appendChild(card(api, AdminT('Cloudflare development mode'), [
      el('p', { text: AdminT('While development mode is on, Cloudflare does not keep its own copies, so every change shows at once. It turns itself off after three hours. Leave it on only while you are actively editing.') }),
      devStatus,
      el('div', { class: 'as-actions' }, [checkBtn, onBtn, offBtn]),
      devNotice,
    ]))
  })
})()
