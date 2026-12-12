import React from 'react'

/**
 * The rules the account screens need on top of the site stylesheet.
 *
 * Kept inside the feature rather than appended to the global stylesheet, so
 * switching accounts off leaves no trace in the CSS the rest of the site
 * downloads. Buttons, shells and cards reuse the site's existing classes,
 * which is why this stays short.
 */
export const AccountStyles: React.FC = () => (
  <style>{`
    .account-switcher { margin: 0 0 1.5rem; padding: .8rem 1rem; border: 1px solid color-mix(in srgb, var(--eg-c-text) 12%, transparent); border-radius: 8px; display: grid; gap: .5rem; }
    .account-switcher__heading { margin: 0; font-size: .95rem; }
    .account-switcher__active { margin: 0; overflow-wrap: anywhere; }
    .account-switcher__list { list-style: none; margin: 0; padding: 0; display: grid; gap: .4rem; }
    .account-switcher button { padding: .5rem .8rem; border: 1px solid color-mix(in srgb, var(--eg-c-text) 25%, transparent); border-radius: 6px; background: var(--eg-c-surface); font: inherit; cursor: pointer; text-align: start; overflow-wrap: anywhere; }
    .account { display: grid; gap: 1.5rem; grid-template-columns: minmax(0, 1fr); align-items: start; }
    /* Tabs across the top on wide screens; the drawer below takes over on phones. */
    .account-nav { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: .25rem; }
    .account-nav a { display: block; padding: .6rem 1.1rem; border-radius: 999px; text-decoration: none; color: inherit; border: 1px solid transparent; }
    .account-nav a:hover { background: color-mix(in srgb, var(--eg-c-text) 6%, transparent); }
    .account-nav a[aria-current='page'] { font-weight: 600; background: color-mix(in srgb, var(--eg-c-primary, var(--eg-c-text)) 14%, transparent); border-color: color-mix(in srgb, var(--eg-c-primary, var(--eg-c-text)) 40%, transparent); }
    @media (min-width: 721px) {
      .account-nav-drawer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem 1rem; padding-bottom: .75rem; border-bottom: 1px solid color-mix(in srgb, var(--eg-c-text) 12%, transparent); }
      .account-nav-drawer .account-link-row { margin: 0; }
    }
    @media (max-width: 720px) { .account-nav { display: block; border: 1px solid color-mix(in srgb, var(--eg-c-text) 12%, transparent); border-radius: 8px; overflow: hidden; } .account-nav a { border-radius: 0; } }
    .member-dialog { width: min(36rem, 94vw); max-height: 90vh; overflow-y: auto; padding: 1.25rem 1.5rem; border: 0; border-radius: 12px; background: var(--eg-c-surface); color: var(--eg-c-text); box-shadow: 0 20px 60px color-mix(in srgb, var(--eg-c-text) 30%, transparent); }
    .member-dialog::backdrop { background: color-mix(in srgb, var(--eg-c-text) 55%, transparent); }
    .member-dialog__head { display: flex; align-items: center; justify-content: space-between; margin-bottom: .75rem; }
    .member-dialog__head h2 { margin: 0; font-size: 1.2rem; }
    .member-dialog__close { border: 0; background: none; font-size: 1.6rem; line-height: 1; cursor: pointer; color: inherit; }
    .account-panel { min-width: 0; }
    /* Off-canvas drawer, mobile only (added 2026-09-26 - see AccountNav.tsx's
       header comment). Desktop keeps the plain always-visible sidebar this
       had before: the toggle button stays hidden and the drawer/backdrop
       rules below only apply inside the ≤720px media query, so nothing here
       changes desktop layout at all. */
    .account-nav-wrap { min-width: 0; }
    .account-nav-toggle { display: none; }
    @media (max-width: 720px) {
      .account-nav-wrap { position: relative; z-index: 100; }
      .account-nav-toggle { display: inline-flex; align-items: center; gap: .6rem; margin-bottom: 1rem; padding: .6rem 1rem; border: 1px solid color-mix(in srgb, var(--eg-c-text) 25%, transparent); border-radius: 6px; background: var(--eg-c-surface); font: inherit; cursor: pointer; }
      .account-nav-toggle__bars, .account-nav-toggle__bars::before, .account-nav-toggle__bars::after { display: block; width: 1.1rem; height: 2px; background: currentColor; border-radius: 1px; }
      .account-nav-toggle__bars { position: relative; }
      .account-nav-toggle__bars::before, .account-nav-toggle__bars::after { content: ''; position: absolute; left: 0; }
      .account-nav-toggle__bars::before { top: -.35rem; }
      .account-nav-toggle__bars::after { top: .35rem; }
      .account-nav-backdrop { position: fixed; inset: 0; background: color-mix(in srgb, var(--eg-c-background) 70%, transparent); z-index: 99; }
      .account-nav-drawer { position: fixed; top: 0; left: 0; bottom: 0; width: 16rem; max-width: 82vw; background: var(--eg-c-surface); z-index: 100; padding: 1.5rem 1.25rem; overflow-y: auto; box-shadow: 2px 0 16px color-mix(in srgb, var(--eg-c-text) 18%, transparent); transform: translateX(-100%); transition: transform .25s ease; }
      .account-nav-drawer--open { transform: translateX(0); }
    }
.portal-search { margin: 0 0 1.5rem; max-width: 40rem; }
    .portal-search__label { display: block; font-weight: 600; margin-bottom: .35rem; }
    .portal-search__field { display: flex; gap: .5rem; align-items: center; }
    .portal-search__field input { flex: 1; min-width: 0; padding: .6rem .8rem; border: 1px solid color-mix(in srgb, var(--eg-c-text) 20%, transparent); border-radius: 8px; font: inherit; }
    .portal-search__field button { padding: .4rem .7rem; border: 1px solid color-mix(in srgb, var(--eg-c-text) 20%, transparent); border-radius: 8px; background: var(--eg-c-surface); font: inherit; cursor: pointer; }
    .portal-search__hint { margin: .5rem 0 0; color: color-mix(in srgb, var(--eg-c-text) 65%, transparent); font-size: .9em; }
    .portal-search__results { margin-top: .75rem; border: 1px solid color-mix(in srgb, var(--eg-c-text) 12%, transparent); border-radius: 8px; padding: .75rem 1rem; }
    .portal-search__results ul { list-style: none; margin: 0 0 .75rem; padding: 0; }
    .portal-search__results li { padding: .2rem 0; }
    .portal-search__results p { margin: .25rem 0; }
    .portal-search__heading { font-size: .95rem; margin: .25rem 0; }
    .portal-search__type { color: color-mix(in srgb, var(--eg-c-text) 60%, transparent); font-size: .85em; }
    .portal-search__status { color: color-mix(in srgb, var(--eg-c-text) 60%, transparent); font-size: .85em; }
        .account-form { display: grid; gap: .9rem; max-width: 30rem; }
    .account-form label { display: grid; gap: .3rem; font-size: .9rem; }
    .account-form input, .account-form select { padding: .55rem .7rem; border: 1px solid color-mix(in srgb, var(--eg-c-text) 25%, transparent); border-radius: 6px; font: inherit; }
    .account-form .account-form__row { display: grid; gap: .9rem; grid-template-columns: 1fr 1fr; }
    @media (max-width: 520px) { .account-form .account-form__row { grid-template-columns: 1fr; } }
    .account-note { font-size: .9rem; margin: .25rem 0 0; }
    .account-note--error { color: var(--eg-c-error); }
    .account-note--success { color: var(--eg-c-success); }
    .account-card { border: 1px solid color-mix(in srgb, var(--eg-c-text) 12%, transparent); border-radius: 8px; padding: 1rem 1.25rem; margin: 0 0 1rem; }
    .account-card h3 { margin: 0 0 .35rem; font-size: 1rem; }
    .account-card p { margin: 0 0 .25rem; }
    .account-form__check { flex-direction: row; align-items: center; gap: .5rem; }
    .member-cal__bar { display: flex; align-items: center; justify-content: space-between; margin: 0 0 .5rem; }
    .member-cal { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border: 1px solid color-mix(in srgb, var(--eg-c-text) 12%, transparent); border-radius: 8px; overflow: hidden; }
    .member-cal__dow { padding: .35rem; font-size: .75rem; text-align: center; background: color-mix(in srgb, var(--eg-c-text) 6%, transparent); }
    .member-cal__day { min-height: 5.5rem; padding: .25rem; border-top: 1px solid color-mix(in srgb, var(--eg-c-text) 10%, transparent); border-left: 1px solid color-mix(in srgb, var(--eg-c-text) 10%, transparent); display: flex; flex-direction: column; gap: .15rem; min-width: 0; }
    .member-cal__day:nth-child(7n + 1) { border-left: 0; }
    .member-cal__day--out { opacity: .45; }
    .member-cal__day--today .member-cal__num { font-weight: 700; text-decoration: underline; }
    .member-cal__num { font-size: .8rem; }
    .member-cal__ev { font-size: .72rem; line-height: 1.2; padding: .1rem .3rem; border-radius: 4px; background: color-mix(in srgb, var(--eg-c-text) 10%, transparent); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-decoration: none; }
    .member-cal__ev--pending { border: 1px dashed currentColor; background: transparent; }
    .member-cal__more { font-size: .7rem; opacity: .7; }
    .member-status { font-size: .72rem; font-weight: 600; padding: .1rem .5rem; border-radius: 999px; background: color-mix(in srgb, var(--eg-c-text) 10%, transparent); vertical-align: middle; }
    @media (max-width: 520px) { .member-cal__day { min-height: 3.5rem; } .member-cal__ev { font-size: .65rem; } }
    .account-card__actions { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .75rem; }
    .account-card__actions button, .account-card__actions a { font-size: .85rem; }
    .account-badge { font-size: .7rem; letter-spacing: .08em; text-transform: uppercase; border: 1px solid currentColor; border-radius: 999px; padding: .1rem .5rem; opacity: .8; }
    .account-table { width: 100%; border-collapse: collapse; }
    .account-table th, .account-table td { text-align: left; padding: .6rem .5rem; border-bottom: 1px solid color-mix(in srgb, var(--eg-c-text) 10%, transparent); font-size: .92rem; }
    .account-empty { opacity: .7; }
    .account-section { margin: 0 0 2.5rem; }
    .account-section h2 { margin: 0 0 .75rem; font-size: 1.15rem; }
    .account-link-row { display: flex; flex-wrap: wrap; gap: 1rem; margin-top: 1rem; font-size: .9rem; }
  `}</style>
)
