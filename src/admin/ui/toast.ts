/** Save, publish and automation results. `ToastHost` in the admin layout shows them in one stack. */
export type ToastInput = { text: string; error?: boolean; href?: string; hrefLabel?: string; sticky?: boolean; key?: string }
export type ToastDetail = ToastInput | { dismiss: string }

export const TOAST_EVENT = 'engage:toast'

// Sent after the current task, so a toast asked for while the page mounts still finds the host listening.
const send = (detail: ToastDetail): void => void setTimeout(() => window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail })))

export const toast = (input: ToastInput): void => send(input)
export const dismissToast = (key: string): void => send({ dismiss: key })
