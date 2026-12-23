import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadDeckIndex } from '../../core/content'
import { db } from '../../core/db'
import type { SituationMeta } from '../../core/types'
import Icon from '../../ui/Icon'
import { CafePickerArt, HarborPickerArt, PostcardStamp } from './Art'
import CafeGame from './CafeGame'
import HarborGame from './HarborGame'
import './games.css'
import { DEFAULT_FALLBACK_TOPIC, LEARNED_TOPIC_ID, extractLearnedTopicIds } from './pool'
import { getCafeBest, getSavedTopic, getStamps, saveTopic } from './storage'

const NONE: never[] = []

/** Pick a word set, then a game. */
function GamePicker() {
  const navigate = useNavigate()
  const [situations, setSituations] = useState<SituationMeta[]>([])
  const [picked, setPicked] = useState(() => getSavedTopic() ?? '')
  const [all, setAll] = useState(false)
  const words = useLiveQuery(async () => (await db.cards.toArray()).filter(c => c.kind === 'word' && c.level > 0), []) ?? NONE
  const [best] = useState(getCafeBest)
  const [stamps] = useState(getStamps)
  useEffect(() => { void loadDeckIndex().then(d => setSituations(d.situations), () => {}) }, [])
  const learned = useMemo(() => extractLearnedTopicIds(words), [words])
  // The mixed set needs four words, like the games themselves.
  const mix = words.length >= 4
  const topic = (picked === LEARNED_TOPIC_ID && !mix ? '' : picked) || (mix ? LEARNED_TOPIC_ID : DEFAULT_FALLBACK_TOPIC)
  const ordered = useMemo(() => [...situations].sort((a, b) => Number(learned.includes(b.id)) - Number(learned.includes(a.id))), [situations, learned])
  const visible = all ? ordered : ordered.filter((s, i) => i < 6 || s.id === topic)
  const pick = (id: string) => { setPicked(id); saveTopic(id) }
  const query = `?topic=${encodeURIComponent(topic)}`
  const won = situations.filter(s => s.id in stamps)
  return (
    <main className="page full">
      <header className="bar-head"><button type="button" className="icon-btn" aria-label="Quay lại" onClick={() => navigate('/review')}><Icon name="back" /></button><h1>Trò chơi</h1></header>
      <div className="stack">
        <Link to={`/review/game/cafe${query}`} className="tile tile-peach game-card"><CafePickerArt /><span><strong>Quán cà phê giờ cao điểm</strong><span>Khách gọi món bằng tiếng Việt, bạn bưng đúng cốc tiếng Anh.{best > 0 && ` Kỷ lục ${best.toLocaleString('vi-VN')} điểm.`}</span></span></Link>
        <Link to={`/review/game/harbor${query}`} className="tile tile-sky game-card"><HarborPickerArt /><span><strong>Câu đèn ở bến cảng</strong><span>Nghe câu, thả cần vào đúng chai từ còn thiếu.</span></span></Link>
      </div>
      <h2 className="page-sub">Chơi với bộ từ nào?</h2>
      <div className="nd-chip-wrap" role="radiogroup" aria-label="Bộ từ">
        {mix && <button type="button" role="radio" aria-checked={topic === LEARNED_TOPIC_ID} className={`chip${topic === LEARNED_TOPIC_ID ? ' on' : ''}`} onClick={() => pick(LEARNED_TOPIC_ID)}>{words.length} từ đã học</button>}
        {visible.map(s => <button key={s.id} type="button" role="radio" aria-checked={topic === s.id} className={`chip${topic === s.id ? ' on' : ''}`} onClick={() => pick(s.id)}><span aria-hidden="true">{s.emoji}</span> {s.titleVi}</button>)}
        {!all && ordered.length > visible.length && <button type="button" className="link-btn" onClick={() => setAll(true)}>Xem hết {ordered.length} chủ đề</button>}
      </div>
      {won.length > 0 && <>
        <h2 className="page-sub">Tem bến cảng</h2>
        <div className="gm-stamps-grid">{won.map(s => <PostcardStamp key={s.id} emoji={s.emoji} title={s.titleVi} unlocked />)}</div>
      </>}
    </main>
  )
}

export default function Games() {
  return (
    <Routes>
      <Route index element={<GamePicker />} />
      <Route path="cafe" element={<CafeGame />} />
      <Route path="harbor" element={<HarborGame />} />
      <Route path="*" element={<Navigate to="/review/game" replace />} />
    </Routes>
  )
}
