/* Categories screen, static version. Same rules and messages as the server-rendered CategoriesClient: every change
   posts to /api/admin-categories, then the tree is re-read. No HTML comes from the server; nodes are built with el(). */
(function () {
  'use strict'

  var ERRORS, GENERIC, LOAD_FAILED, PRODUCTS_FAILED, SCOPE_LABEL, BLOG_NOTE, INTRO, CONFIRM_DELETE
  // Texts are read when the screen starts, after the person's language file has loaded.
  function initText() {
    ERRORS = {
      cycle: AdminT('A category cannot be moved under itself or one of its own sub categories.'),
      'too-deep': AdminT('Categories can be nested up to six levels deep.'),
      name: AdminT('A name is needed.'),
      missing: AdminT('That category was not found. Reload the page.'),
    }
    GENERIC = AdminT('Could not save. Try again.')
    LOAD_FAILED = AdminT('Categories could not be loaded. Check the connection and reload.')
    PRODUCTS_FAILED = AdminT('Products could not be loaded. Try again.')
    SCOPE_LABEL = { shop: AdminT('Shop'), blog: AdminT('Blog') }
    BLOG_NOTE = AdminT('Blog posts keep their own category names. A name that matches a category here gets this tree, its address and its breadcrumbs; posts in a sub category also show in the parent.')
    INTRO = AdminT('Nested categories for the shop and the blog. Add a category under another one, move it, or change the order. Slugs become the address of the category page.')
    CONFIRM_DELETE = AdminT('Delete this category? Its sub categories move up one level. Products and posts are not deleted.')
  }

  var api, el, main
  var state = {
    scope: 'shop',
    shopEnabled: false,
    rows: { shop: [], blog: [] },
    products: null,
    error: null,
    busy: false,
    newName: '',
    newParent: '',
    renaming: null,
    assign: null,
  }
  var busyControls = []

  function byOrder(a, b) {
    return (a.sortOrder - b.sortOrder) || a.name.localeCompare(b.name) || (a.id - b.id)
  }

  // The tree in display order (parents before their children), each with its depth. Same rules as features/categories/tree.ts.
  function flatten(rows) {
    var ids = {}
    var seen = {}
    var out = []
    rows.forEach(function (r) { ids[r.id] = true })
    function walk(parentId, depth) {
      rows
        .filter(function (r) { return parentId === null ? (r.parentId === null || !ids[r.parentId]) : r.parentId === parentId })
        .sort(byOrder)
        .forEach(function (r) {
          if (seen[r.id]) return
          seen[r.id] = true
          out.push({ row: r, depth: depth })
          walk(r.id, depth + 1)
        })
    }
    walk(null, 0)
    return out
  }

  // The category and every category below it.
  function descendantIds(rows, id) {
    var out = [id]
    for (var i = 0; i < out.length; i++) {
      var parent = out[i]
      rows.forEach(function (r) { if (r.parentId === parent && out.indexOf(r.id) === -1) out.push(r.id) })
    }
    return out
  }

  function currentRows() { return state.rows[state.scope] }

  function setBusyControls(value) {
    busyControls.forEach(function (c) { c.disabled = value })
  }

  function busyButton(label, onClick, attrs) {
    var b = el('button', Object.assign({ type: 'button', class: 'btn btn-outline', text: label }, attrs || {}))
    b.disabled = state.busy
    busyControls.push(b)
    if (onClick) b.addEventListener('click', onClick)
    return b
  }

  function fetchTree(scope) {
    return api('/api/admin-categories?scope=' + scope).then(function (res) {
      if (!Array.isArray(res.body.rows)) return false
      state.rows[scope] = res.body.rows
      return true
    }).catch(function () { return false })
  }

  function fetchProducts() {
    if (state.products) return Promise.resolve(true)
    return api('/api/admin-categories-products').then(function (res) {
      if (!Array.isArray(res.body.products)) return false
      state.products = res.body.products
      return true
    }).catch(function () { return false })
  }

  // Every change: post, then re-read the tree of the scope it was sent for. Resolves true when it saved.
  function send(body) {
    var scope = state.scope
    state.busy = true
    state.error = null
    setBusyControls(true)
    return api('/api/admin-categories', { method: 'POST', json: Object.assign({ scope: scope }, body) })
      .then(function (res) {
        if (!res.ok || !res.body.ok) {
          var key = res.body.error
          state.error = Object.prototype.hasOwnProperty.call(ERRORS, key) ? ERRORS[key] : GENERIC
          return false
        }
        return fetchTree(scope).then(function () { return true })
      })
      .catch(function () {
        state.error = GENERIC
        return false
      })
      .then(function (ok) {
        state.busy = false
        render()
        return ok
      })
  }

  function openAssign(id) {
    return Promise.all([fetchProducts(), api('/api/admin-categories?scope=shop&links=' + id)]).then(function (out) {
      var ids = out[1].body && Array.isArray(out[1].body.ids) ? out[1].body.ids : []
      state.assign = { id: id, ids: ids }
      render()
    })
  }

  function tabs() {
    var wrap = el('div', { class: 'as-tabs', role: 'tablist', 'aria-label': AdminT('Category type') })
    ;['shop', 'blog'].forEach(function (s) {
      var b = el('button', { type: 'button', role: 'tab', 'aria-selected': String(state.scope === s), class: 'btn btn-outline', text: SCOPE_LABEL[s] })
      b.addEventListener('click', function () {
        state.scope = s
        state.renaming = null
        state.assign = null
        state.error = null
        render()
      })
      wrap.appendChild(b)
    })
    return wrap
  }

  function addForm(flat) {
    var nameInput = el('input', { id: 'cat-new-name', type: 'text', maxlength: '120', required: '' })
    nameInput.value = state.newName
    nameInput.addEventListener('input', function () { state.newName = nameInput.value })

    var parentSelect = el('select', { id: 'cat-new-parent' })
    parentSelect.appendChild(el('option', { value: '', text: AdminT('Top level') }))
    flat.forEach(function (n) {
      parentSelect.appendChild(el('option', { value: String(n.row.id), text: '- '.repeat(n.depth) + n.row.name }))
    })
    parentSelect.value = state.newParent
    parentSelect.addEventListener('change', function () { state.newParent = parentSelect.value })

    var submit = busyButton(AdminT('Add category'), null, { type: 'submit' })
    var form = el('form', { class: 'cat-add', 'aria-label': AdminT('Add category') }, [
      el('label', { for: 'cat-new-name', text: AdminT('Name') }), nameInput,
      el('label', { for: 'cat-new-parent', text: AdminT('Under') }), parentSelect,
      submit,
    ])
    form.addEventListener('submit', function (event) {
      event.preventDefault()
      send({ action: 'add', name: state.newName, parentId: state.newParent ? Number(state.newParent) : null }).then(function (ok) {
        if (ok) state.newName = ''
        render()
      })
    })
    return form
  }

  function nameCell(node) {
    var r = node.row
    var td = el('td')
    td.style.paddingInlineStart = (node.depth * 1.5 + 0.5) + 'rem'
    if (!state.renaming || state.renaming.id !== r.id) {
      td.appendChild(document.createTextNode(r.name))
      return td
    }
    var nameIn = el('input', { 'aria-label': AdminT('Name'), maxlength: '120' })
    nameIn.value = state.renaming.name
    nameIn.addEventListener('input', function () { state.renaming.name = nameIn.value })
    var slugIn = el('input', { 'aria-label': AdminT('Slug'), maxlength: '120' })
    slugIn.value = state.renaming.slug
    slugIn.addEventListener('input', function () { state.renaming.slug = slugIn.value })
    var save = busyButton(AdminT('Save'), function () {
      var pending = state.renaming
      send({ action: 'rename', id: r.id, name: pending.name, slug: pending.slug }).then(function (ok) {
        if (ok) state.renaming = null
        render()
      })
    })
    td.appendChild(nameIn)
    td.appendChild(document.createTextNode(' '))
    td.appendChild(slugIn)
    td.appendChild(document.createTextNode(' '))
    td.appendChild(save)
    return td
  }

  function moveCell(node, rows, flat) {
    var r = node.row
    var blocked = descendantIds(rows, r.id)
    var select = el('select', { 'aria-label': AdminT('Move under') + ': ' + r.name })
    select.appendChild(el('option', { value: '', text: AdminT('Top level') }))
    flat.forEach(function (n) {
      if (blocked.indexOf(n.row.id) !== -1) return
      select.appendChild(el('option', { value: String(n.row.id), text: '- '.repeat(n.depth) + n.row.name }))
    })
    var parentKnown = r.parentId !== null && rows.some(function (x) { return x.id === r.parentId })
    select.value = parentKnown ? String(r.parentId) : ''
    select.disabled = state.busy
    busyControls.push(select)
    select.addEventListener('change', function () {
      send({ action: 'move', id: r.id, parentId: select.value ? Number(select.value) : null })
    })
    return el('td', {}, [select])
  }

  function actionsCell(node) {
    var r = node.row
    var td = el('td')
    function gap() { td.appendChild(document.createTextNode(' ')) }
    td.appendChild(busyButton(AdminT('Up'), function () { send({ action: 'reorder', id: r.id, direction: 'up' }) }, { 'aria-label': AdminT('Up') + ': ' + r.name }))
    gap()
    td.appendChild(busyButton(AdminT('Down'), function () { send({ action: 'reorder', id: r.id, direction: 'down' }) }, { 'aria-label': AdminT('Down') + ': ' + r.name }))
    gap()
    var rename = el('button', { type: 'button', class: 'btn btn-outline', text: AdminT('Rename') })
    td.appendChild(rename)
    rename.addEventListener('click', function () {
      state.renaming = { id: r.id, name: r.name, slug: r.slug }
      render()
    })
    gap()
    if (state.scope === 'shop' && state.shopEnabled) {
      var products = el('button', { type: 'button', class: 'btn btn-outline', text: AdminT('Products') })
      products.addEventListener('click', function () { openAssign(r.id) })
      td.appendChild(products)
      gap()
    }
    td.appendChild(busyButton(AdminT('Delete'), function () {
      if (window.confirm(CONFIRM_DELETE)) send({ action: 'delete', id: r.id })
    }))
    return td
  }

  function table(flat) {
    var rows = currentRows()
    var thead = el('thead', {}, [el('tr', {}, [
      el('th', { scope: 'col', text: AdminT('Name') }),
      el('th', { scope: 'col', text: AdminT('Slug') }),
      el('th', { scope: 'col', text: AdminT('Move under') }),
      el('th', { scope: 'col', text: AdminT('Actions') }),
    ])])
    var tbody = el('tbody')
    flat.forEach(function (node) {
      tbody.appendChild(el('tr', {}, [
        nameCell(node),
        el('td', {}, [el('code', { text: node.row.slug })]),
        moveCell(node, rows, flat),
        actionsCell(node),
      ]))
    })
    return el('div', { class: 'cat-table-wrap' }, [el('table', { class: 'as-table' }, [thead, tbody])])
  }

  function picker() {
    var a = state.assign
    var nodes = []
    nodes.push(el('legend', { text: AdminT('Products in this category') }))
    nodes.push(el('p', { class: 'as-muted', text: AdminT('Products also show in every parent category.') }))
    if (state.products === null) {
      nodes.push(el('p', { class: 'as-notice as-notice--error', role: 'alert', text: PRODUCTS_FAILED }))
    } else {
      var list = el('div', { class: 'cat-picker' })
      state.products.forEach(function (p) {
        var box = el('input', { type: 'checkbox' })
        box.checked = a.ids.indexOf(p.id) !== -1
        box.addEventListener('change', function () {
          a.ids = box.checked ? a.ids.concat([p.id]) : a.ids.filter(function (n) { return n !== p.id })
        })
        list.appendChild(el('label', { class: 'cat-picker-check' }, [box, document.createTextNode(' ' + String(p.title))]))
      })
      nodes.push(list)
    }
    var save = busyButton(AdminT('Save'), function () {
      send({ action: 'links', id: a.id, docIds: a.ids }).then(function (ok) {
        if (ok) state.assign = null
        render()
      })
    })
    var cancel = el('button', { type: 'button', class: 'btn btn-outline', text: AdminT('Cancel') })
    cancel.addEventListener('click', function () {
      state.assign = null
      render()
    })
    nodes.push(el('div', { class: 'as-actions' }, [save, cancel]))
    return el('fieldset', { class: 'cat-picker-fieldset' }, nodes)
  }

  function render() {
    busyControls = []
    var flat = flatten(currentRows())
    main.textContent = ''
    main.appendChild(el('h1', { text: AdminT('Categories') }))
    main.appendChild(el('p', { class: 'as-muted', text: INTRO }))
    main.appendChild(tabs())
    if (state.scope === 'blog') main.appendChild(el('p', { class: 'as-muted', text: BLOG_NOTE }))
    if (state.error) main.appendChild(el('p', { class: 'as-notice as-notice--error', role: 'alert', text: state.error }))
    main.appendChild(addForm(flat))
    if (flat.length === 0) main.appendChild(el('p', { role: 'status', text: AdminT('No categories yet. Add the first one above.') }))
    else main.appendChild(table(flat))
    if (state.assign && state.scope === 'shop') main.appendChild(picker())
  }

  document.addEventListener('admin-static-ready', function () {
    initText()
    api = window.AdminStatic.api
    el = window.AdminStatic.el
    main = window.AdminStatic.main
    var allowed = window.AdminStatic.shell.screens.categories
    main.textContent = ''
    main.appendChild(el('h1', { text: AdminT('Categories') }))
    if (!allowed) {
      main.appendChild(el('p', { class: 'as-muted', text: AdminT('You do not have permission to open this screen.') }))
      return
    }
    state.shopEnabled = Boolean(allowed.shopEnabled)
    state.scope = state.shopEnabled || !allowed.blogEnabled ? 'shop' : 'blog'
    main.appendChild(el('p', { class: 'as-muted', text: AdminT('Loading...') }))
    Promise.all([fetchTree('shop'), fetchTree('blog')]).then(function (loaded) {
      if (!loaded[0] || !loaded[1]) state.error = LOAD_FAILED
      render()
    })
  })
})()
