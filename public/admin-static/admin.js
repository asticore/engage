/* Static admin shell (pilot). Loaded from the release assets. One JSON call (/api/admin-shell) gives the menu,
   the person and what they may open; the screen script then draws itself. No HTML comes from the Worker. */
(function () {
  'use strict'
  var OPEN_KEY = 'as-nav-open'
  // Translations for this person's language ({ English text: translation }), loaded in start(). English needs none.
  var strings = {}
  window.AdminT = function (text) { return Object.prototype.hasOwnProperty.call(strings, text) ? strings[text] : text }

  function el(tag, attrs, children) {
    var node = document.createElement(tag)
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === 'text') node.textContent = attrs[key]
      else if (key === 'hidden') node.hidden = Boolean(attrs[key])
      else node.setAttribute(key, attrs[key])
    })
    ;(children || []).forEach(function (child) { node.appendChild(child) })
    return node
  }

  function applyTheme() {
    try {
      var pref = localStorage.getItem('ac-theme')
      if (pref === 'light' || pref === 'dark' || pref === 'auto') document.documentElement.setAttribute('data-theme', pref)
    } catch (_e) { /* storage blocked: keep auto */ }
  }

  function readOpen() {
    try { return JSON.parse(localStorage.getItem(OPEN_KEY) || '{}') || {} } catch (_e) { return {} }
  }

  function drawNav(shell) {
    var nav = document.getElementById('as-nav')
    var open = readOpen()
    var here = location.pathname
    nav.textContent = ''
    nav.appendChild(el('div', { class: 'as-nav__brand', text: shell.siteName || AdminT('Admin') }))
    nav.appendChild(el('a', { class: 'as-nav__link', href: shell.adminRoot || '/admin', text: AdminT('Home') }))
    shell.groups.forEach(function (group) {
      var items = el('div', { class: 'as-nav__items' })
      group.entities.forEach(function (entity) {
        var link = el('a', { class: 'as-nav__link', href: entity.href, text: entity.label })
        if (entity.href === here) link.setAttribute('aria-current', 'page')
        items.appendChild(link)
      })
      var startOpen = Boolean(open[group.label]) || group.entities.some(function (entity) { return entity.href === here })
      items.hidden = !startOpen
      var toggle = el('button', { type: 'button', class: 'as-nav__toggle', 'aria-expanded': String(startOpen), text: group.label })
      toggle.addEventListener('click', function () {
        var next = items.hidden
        items.hidden = !next
        toggle.setAttribute('aria-expanded', String(next))
        open[group.label] = next
        try { localStorage.setItem(OPEN_KEY, JSON.stringify(open)) } catch (_e) { /* ignore */ }
      })
      nav.appendChild(el('div', { class: 'as-nav__group' }, [toggle, items]))
    })
    var prefs = el('a', { class: 'as-nav__link', href: (shell.adminRoot || '/admin') + '/settings/my-preferences' })
    if (shell.photoUrl) prefs.appendChild(el('img', { class: 'as-nav__photo', src: shell.photoUrl, alt: '' }))
    prefs.appendChild(document.createTextNode(shell.displayName || AdminT('My preferences')))
    nav.appendChild(el('div', { class: 'as-nav__foot' }, [prefs]))
  }

  async function start() {
    applyTheme()
    var res
    try {
      res = await fetch('/api/admin-shell', { credentials: 'include', headers: { Accept: 'application/json' } })
    } catch (_e) {
      document.getElementById('as-main').textContent = 'Could not load. Check the connection and reload.'
      return
    }
    if (res.status === 401) { location.replace('/admin/login'); return }
    if (!res.ok) { document.getElementById('as-main').textContent = 'Something went wrong. Reload to try again.'; return }
    var shell = await res.json()
    if (shell.locale) document.documentElement.setAttribute('lang', shell.locale)
    if (shell.dir === 'rtl' || shell.dir === 'ltr') document.documentElement.setAttribute('dir', shell.dir)
    if (shell.locale && shell.locale !== 'en') {
      try {
        var tr = await fetch('/admin-static/strings/' + encodeURIComponent(shell.locale) + '.json')
        if (tr.ok) strings = await tr.json()
      } catch (_e) { /* keep English */ }
    }
    drawNav(shell)
    // Helpers every static screen shares. Screens are plain scripts in /admin-static/screens/.
    function api(url, options) {
      var init = Object.assign({ credentials: 'include' }, options || {})
      if (init.json !== undefined) {
        init.method = init.method || 'POST'
        init.headers = Object.assign({ 'Content-Type': 'application/json' }, init.headers || {})
        init.body = JSON.stringify(init.json)
        delete init.json
      }
      return fetch(url, init).then(function (res) {
        return res.json().catch(function () { return {} }).then(function (body) { return { ok: res.ok, status: res.status, body: body } })
      })
    }
    function card(title, nodes) {
      return el('section', { class: 'card as-card' }, [
        el('div', { class: 'card-header' }, [el('strong', { text: title })]),
        el('div', { class: 'card-body' }, nodes),
      ])
    }
    function notice(holder, tone, text) {
      holder.textContent = ''
      if (text) holder.appendChild(el('p', { class: 'as-notice as-notice--' + tone, role: 'status', text: text }))
    }
    function field(label, control) {
      return el('label', { class: 'as-field' }, [el('span', { class: 'as-field__label', text: label }), control])
    }
    window.AdminStatic = { shell: shell, el: el, main: document.getElementById('as-main'), api: api, card: card, notice: notice, field: field }
    document.dispatchEvent(new CustomEvent('admin-static-ready', { detail: shell }))
  }

  start()
})()
