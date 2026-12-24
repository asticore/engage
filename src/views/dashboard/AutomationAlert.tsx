import { AdminLink } from '@/admin/adminRoute/AdminLink'

/** Home's red mark for automations that are failing (63q). Retry and Turn off are on each one's card. */
export const AutomationAlert: React.FC<{ failing: number }> = ({ failing }) => (
  <p className="eg-home__alert" role="alert">
    <span className="eg-home__alert-count">{failing}</span>
    {failing === 1 ? 'automation is failing.' : 'automations are failing.'} <AdminLink path="/settings/automations">Retry or turn off</AdminLink>
  </p>
)
