// Small SVG/CSS ornaments shared by every screen (P-004). Decorative only: always aria-hidden.
import styles from './ornaments.module.css'

export function Rosette({ className }: { className?: string }) {
  return (
    <svg className={`${styles.rosette} ${className ?? ''}`} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy="-5.5" rx="3.6" ry="5.4" transform={`rotate(${a})`} fill="none" stroke="currentColor" strokeWidth="1" />
      ))}
      <circle r="2.4" fill="currentColor" />
    </svg>
  )
}

export function Diamond({ hollow, className }: { hollow?: boolean; className?: string }) {
  return <span aria-hidden="true" className={`${styles.diamond} ${hollow ? styles.hollow : ''} ${className ?? ''}`} />
}

/** A hairline that fades out; `center` fades both ways around an optional ornament. */
export function Rule({ direction = 'out', className }: { direction?: 'out' | 'in' | 'center'; className?: string }) {
  return <span aria-hidden="true" className={`${styles.rule} ${styles[direction]} ${className ?? ''}`} />
}
