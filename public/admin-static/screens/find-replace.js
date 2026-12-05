/* Find and replace screen, static version. Same JSON route as the server-rendered screen: POST /api/admin-find-replace.
   Preview writes nothing; apply changes only the matches the person confirmed from the preview. */
(function () {
  'use strict'


  var TIP_FIND, TIP_REPLACE, TIP_WHOLE, MSG_FAIL, MSG_NET
  // Read when the screen starts, after the person's language file has loaded.
  function initText() {
    TIP_FIND = AdminT('The exact text to look for. Spaces count.')
    TIP_REPLACE = AdminT('Leave this empty to delete the found text.')
    TIP_WHOLE = AdminT('Only match the text as a whole word, not inside a longer word.')
    MSG_FAIL = AdminT('Something went wrong. Try again.')
    MSG_NET = AdminT('Could not reach the server. Check your connection and try again.')
  }

  function summaryLine(preview) {
    if (preview.matches === 0) return AdminT('Nothing matches. Nothing would be changed.')
    var items = preview.documents + ' ' + (preview.documents === 1 ? AdminT('item') : AdminT('items'))
    return preview.matches + ' ' + (preview.matches === 1 ? AdminT('match') : AdminT('matches')) + ' in ' + items + '.'
  }

  document.addEventListener('admin-static-ready', function () {
    initText()
    var admin = window.AdminStatic
    var el = admin.el
    var main = admin.main
    main.textContent = ''
    main.appendChild(el('h1', { text: AdminT('Find and replace') }))

    var places = admin.shell.screens.findReplace
    if (!places || places.length === 0) {
      main.appendChild(el('p', { class: 'as-muted', text: AdminT('You do not have permission to open this screen.') }))
      return
    }

    // Same state as the React client: a preview only applies to the exact options it was made from.
    var state = {
      find: '',
      replace: '',
      caseSensitive: false,
      wholeWord: false,
      picked: places.map(function (place) { return place.key }),
      preview: null,
      busy: null,
      error: null,
      applied: null,
    }

    function optionsOf() {
      return {
        find: state.find,
        replace: state.replace,
        caseSensitive: state.caseSensitive,
        wholeWord: state.wholeWord,
        collections: state.picked.slice(),
      }
    }

    function currentFresh() {
      if (!state.preview) return null
      return state.preview.key === JSON.stringify(optionsOf()) ? state.preview.result : null
    }

    function callTool(body) {
      return admin.api('/api/admin-find-replace', { method: 'POST', json: body }).then(function (res) {
        if (!res.ok) {
          return { ok: false, error: res.body && typeof res.body.error === 'string' ? res.body.error : MSG_FAIL }
        }
        return { ok: true, data: res.body || {} }
      }, function () {
        return { ok: false, error: MSG_NET }
      })
    }

    function runPreview() {
      var options = optionsOf()
      var key = JSON.stringify(options)
      state.busy = 'preview'
      state.error = null
      state.applied = null
      render()
      callTool(Object.assign({ mode: 'preview' }, options)).then(function (outcome) {
        state.busy = null
        if (!outcome.ok) {
          state.preview = null
          state.error = outcome.error
        } else {
          state.preview = { key: key, result: outcome.data }
        }
        render()
      })
    }

    function runApply() {
      var fresh = currentFresh()
      if (!fresh) return
      var options = optionsOf()
      state.busy = 'apply'
      state.error = null
      render()
      callTool(Object.assign({ mode: 'apply', expect: fresh.matches }, options)).then(function (outcome) {
        state.busy = null
        state.preview = null
        if (!outcome.ok) {
          state.error = outcome.error
        } else {
          var data = outcome.data
          state.applied = {
            matches: Number(data.matches) || 0,
            updated: Number(data.updated) || 0,
            refused: Number(data.refused) || 0,
            message: typeof data.message === 'string' ? data.message : AdminT('Done.'),
          }
        }
        render()
      })
    }

    function togglePlace(key, on) {
      var at = state.picked.indexOf(key)
      if (on && at === -1) state.picked.push(key)
      if (!on && at !== -1) state.picked.splice(at, 1)
      render()
    }

    function checkbox(label, checked, onChange, title) {
      var input = el('input', { type: 'checkbox' })
      input.checked = checked
      input.addEventListener('change', function () { onChange(input.checked) })
      var attrs = { class: 'fr-check' }
      if (title) attrs.title = title
      return el('label', attrs, [input, document.createTextNode(label)])
    }

    function textField(id, label, tip, maxlength, onInput, value) {
      var input = el('input', { class: 'fr-input', id: id, maxlength: String(maxlength), type: 'text', title: tip })
      input.value = value
      input.addEventListener('input', function () { onInput(input.value); render() })
      return el('div', { class: 'fr-field' }, [el('label', { class: 'fr-label', for: id, text: label }), input])
    }

    // Controls are built once so typing keeps focus. render() only redraws the buttons and results.
    var previewBtn = el('button', { type: 'button', class: 'btn btn-outline', text: AdminT('Preview matches') })
    previewBtn.addEventListener('click', runPreview)
    var errorHolder = el('div')
    var results = el('div')

    var placeBoxes = places.map(function (place) {
      return checkbox(place.label, true, function (on) { togglePlace(place.key, on) })
    })

    var form = el('section', { class: 'card as-card fr-card', 'aria-labelledby': 'fr-form-heading' }, [
      el('h2', { class: 'fr-heading', id: 'fr-form-heading', text: AdminT('What to change') }),
      textField('fr-find', AdminT('Find this text'), TIP_FIND, 200, function (v) { state.find = v }, state.find),
      textField('fr-replace', AdminT('Replace it with'), TIP_REPLACE, 500, function (v) { state.replace = v }, state.replace),
      el('fieldset', { class: 'fr-fieldset' }, [
        el('legend', { class: 'fr-label', text: AdminT('Options') }),
        checkbox(AdminT('Match upper and lower case'), false, function (on) { state.caseSensitive = on; render() }),
        checkbox(AdminT('Whole words only'), false, function (on) { state.wholeWord = on; render() }, TIP_WHOLE),
      ]),
      el('fieldset', { class: 'fr-fieldset' }, [el('legend', { class: 'fr-label', text: AdminT('Where to look') })].concat(placeBoxes)),
      el('div', { class: 'fr-actions' }, [previewBtn]),
    ])

    var intro = el('p', {
      class: 'fr-intro',
      text: AdminT('Change a word or phrase across your content. You see every match first, and nothing changes until you confirm. Only the text on the page is changed. Links, images and layout stay as they are.'),
    })

    main.appendChild(el('div', { class: 'fr-page' }, [intro, form, errorHolder, results]))

    function previewCard(fresh) {
      var counts = places
        .filter(function (place) { return state.picked.indexOf(place.key) !== -1 })
        .map(function (place) {
          var c = fresh.perCollection[place.key] || {}
          return el('li', { text: place.label + ': ' + (c.matches || 0) + ' in ' + (c.documents || 0) })
        })
      var nodes = [
        el('h2', { class: 'fr-heading', id: 'fr-preview-heading', text: AdminT('Preview') }),
        el('p', { class: 'fr-summary', text: summaryLine(fresh) }),
        el('ul', { class: 'fr-counts' }, counts),
      ]
      if (fresh.truncated) {
        nodes.push(el('p', { class: 'fr-note', text: AdminT('Only the first part of the content was checked. Search fewer places to see every match.') }))
      }
      if (fresh.samples && fresh.samples.length > 0) {
        nodes.push(el('p', { class: 'fr-note', text: 'Showing up to ' + String(fresh.sampleLimit) + ' matches.' }))
        nodes.push(el('ol', { class: 'fr-samples' }, fresh.samples.map(function (sample) {
          return el('li', { class: 'fr-sample' }, [
            el('span', { class: 'fr-sample-place', text: sample.collection + ' | ' + sample.title + ' | ' + sample.field }),
            el('span', { class: 'fr-sample-text' }, [
              document.createTextNode(sample.before),
              el('mark', { class: 'fr-mark', text: sample.match }),
              document.createTextNode(sample.after),
            ]),
          ])
        })))
      }
      if (fresh.matches > 0) {
        var confirmLabel = fresh.matches === 1 ? AdminT('Replace 1 match') : 'Replace ' + fresh.matches + ' matches'
        var replaceBtn = el('button', {
          type: 'button',
          class: 'btn tone-danger',
          text: state.busy === 'apply' ? AdminT('Replacing...') : confirmLabel,
        })
        replaceBtn.disabled = state.busy !== null
        replaceBtn.addEventListener('click', runApply)
        var cancelBtn = el('button', { type: 'button', class: 'btn btn-ghost', text: AdminT('Cancel') })
        cancelBtn.disabled = state.busy !== null
        cancelBtn.addEventListener('click', function () { state.preview = null; render() })
        nodes.push(el('div', { class: 'fr-actions' }, [replaceBtn, cancelBtn]))
      }
      return el('section', { class: 'card as-card fr-card', 'aria-live': 'polite', 'aria-labelledby': 'fr-preview-heading' }, nodes)
    }

    function appliedCard(applied) {
      var nodes = [
        el('h2', { class: 'fr-heading', text: AdminT('Done') }),
        el('p', { class: 'fr-summary', text: applied.message }),
      ]
      if (applied.refused > 0) {
        nodes.push(el('p', { class: 'fr-note', text: AdminT('Some items were refused, usually because of a lock or the role rules. Check them one at a time.') }))
      }
      return el('section', { class: 'card as-card fr-card', 'aria-live': 'polite' }, nodes)
    }

    function render() {
      var canPreview = state.find.trim() !== '' && state.picked.length > 0 && state.busy === null
      previewBtn.disabled = !canPreview
      previewBtn.textContent = state.busy === 'preview' ? AdminT('Searching...') : AdminT('Preview matches')

      errorHolder.textContent = ''
      if (state.error) errorHolder.appendChild(el('p', { class: 'fr-error', role: 'alert', text: state.error }))

      results.textContent = ''
      var fresh = currentFresh()
      if (fresh) results.appendChild(previewCard(fresh))
      if (state.applied) results.appendChild(appliedCard(state.applied))
    }

    render()
  })
})()
