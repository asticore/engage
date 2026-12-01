import type { ElementDef } from './registry'

/**
 * Custom element (34d2): places an element an administrator built under Settings > Custom elements. Server rendered
 * (SITE_ELEMENT_TYPES) because it needs the page path. The code runs in a sandboxed frame like Embed code, and only
 * from a published page. Renderer: src/components/blocks/elements/CustomElementServer.tsx; design: src/lib/customElement.ts.
 * With no saved custom elements the picker is empty and the element draws nothing, so it is inert until one is built.
 */
export const CUSTOM_ELEMENT_ELEMENTS: ElementDef[] = [
  {
    type: 'custom-element', label: 'Custom element', icon: '{ }', category: 'media',
    description: 'An element built by an administrator from HTML, CSS and JavaScript (Settings > Custom elements). Runs in an isolated frame, on the published page only.',
    fields: [
      { name: 'elementId', label: 'Custom element', type: 'select', optionsUrl: '/api/admin-custom-elements?options=1', options: [], helpText: 'Pick one from the list. Build them under Settings > Custom elements (administrators only).' },
      { name: 'propValues', label: 'Values', type: 'textarea', helpText: 'One per line: name = value. The element reads them from window.egProps. Names not defined on the element are ignored.' },
      { name: 'title', label: 'Title (for screen readers)', type: 'text', helpText: 'Describes the content. Defaults to the element name.' },
      { name: 'height', label: 'Height in px', type: 'number', width: 'half', helpText: 'Leave empty or 0 to resize automatically.' },
      { name: 'slot', label: 'Receive the product configurator choice (3D try-on slot)', type: 'checkbox', helpText: 'The element can read the choice from window.egSlot (egSlot.selection and egSlot.onChange(fn)).' },
      {
        name: 'consentCategory', label: 'Consent needed', type: 'select', width: 'half',
        options: [{ label: 'None (your own code)', value: 'necessary' }, { label: 'Marketing cookies', value: 'marketing' }, { label: 'Analytics cookies', value: 'analytics' }, { label: 'Preferences cookies', value: 'preferences' }],
      },
    ],
    defaultProps: () => ({ elementId: undefined, propValues: '', title: '', height: 0, slot: false, consentCategory: 'necessary' }),
  },
]
