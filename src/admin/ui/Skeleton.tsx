/**
 * Placeholders shown while a tile grid or a list is still loading. They take the same room as the real thing, so the
 * page does not jump. Styles are in bold-chrome.css.
 */

const items = (count: number) => Array.from({ length: count }, (_, n) => n)

export function SkeletonTiles({ count, label = 'Loading' }: { count: number; label?: string }) {
  return (
    <div aria-label={label} className="ac-skel-tiles" role="status">
      {items(count).map((n) => (
        <div aria-hidden="true" className="ac-skel ac-skel--tile" key={n} />
      ))}
    </div>
  )
}

export function SkeletonRows({ count, label = 'Loading' }: { count: number; label?: string }) {
  return (
    <div aria-label={label} className="ac-skel-rows" role="status">
      {items(count).map((n) => (
        <div aria-hidden="true" className="ac-skel ac-skel--row" key={n} />
      ))}
    </div>
  )
}
