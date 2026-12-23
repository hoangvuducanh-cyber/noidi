export default function Switch({ on, label, note, disabled, onToggle }: { on: boolean; label: string; note?: string; disabled?: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="st-row" disabled={disabled} onClick={onToggle}>
      <span className="grow"><strong>{label}</strong>{note && <span>{note}</span>}</span>
      <i className={`st-switch${on ? ' on' : ''}`} />
    </button>
  )
}
