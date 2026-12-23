import Sheet from '../../ui/Sheet'
import { getLevelMetas } from './goldenHelpers'

/** What the five memory levels mean and how many cards sit on each. */
export default function LevelInfoSheet({ counts, onClose }: { counts?: number[]; onClose: () => void }) {
  return (
    <Sheet title="5 cấp độ nhớ" onClose={onClose}>
      <p className="nd-sub">Trả lời đúng thì thẻ lên một cấp và lâu hơn mới hỏi lại. Sai thì lùi hai cấp để gặp lại sớm.</p>
      <ul className="lv-list">
        {getLevelMetas().map((l, i) => (
          <li key={l.level} className={`l${l.level}`}>
            <b className="pill">{l.level}</b>
            <span className="grow"><strong>{l.title}</strong><span>Hỏi lại sau {l.waitLabel}</span></span>
            {counts && <span className="n">{counts[i]} thẻ</span>}
          </li>
        ))}
      </ul>
      <button type="button" className="btn primary block" onClick={onClose}>Hiểu rồi</button>
    </Sheet>
  )
}
