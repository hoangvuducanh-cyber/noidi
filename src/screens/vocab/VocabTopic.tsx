import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams } from 'react-router-dom'
import { loadDeckIndex, loadVocab } from '../../core/content'
import { db } from '../../core/db'
import { sfx } from '../../core/fx'
import { speak } from '../../core/speech'
import { markKnown, unmarkKnown } from '../../core/srs'
import type { Card, SituationMeta, Word } from '../../core/types'
import Icon from '../../ui/Icon'
import { FinishCard } from '../../ui/Session'
import { LevelDots } from './VocabWidgets'
import { wordCard } from './vocabHelpers'

export default function VocabTopic() {
  const { situationId = '' } = useParams()
  const navigate = useNavigate()
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const [meta, setMeta] = useState<SituationMeta | null>(null)
  const [set, setSet] = useState<{ id: string; words: Word[] } | null>(null)

  useEffect(() => {
    let active = true
    void loadDeckIndex().then(d => { if (active) setMeta(d.situations.find(s => s.id === situationId) ?? null) }, () => {})
    loadVocab(situationId).then(v => { if (active) setSet({ id: situationId, words: v.words ?? [] }) }, () => { if (active) setSet({ id: situationId, words: [] }) })
    return () => { active = false }
  }, [situationId])

  const byId = useMemo(() => new Map((cards ?? []).map(c => [c.id, c])), [cards])
  const words = set?.id === situationId ? set.words : null
  const fresh = (words ?? []).filter(w => !byId.get(w.id)?.level).length

  async function toggleKnown(w: Word, card?: Card) {
    const c = card ?? (await wordCard(w, situationId))
    await db.cards.put(card?.known ? unmarkKnown(c) : markKnown(c))
    sfx.flip()
  }

  return (
    <main className="page full">
      <header className="bar-head">
        <button type="button" className="icon-btn" aria-label="Quay lại" onClick={() => navigate('/vocab')}><Icon name="back" /></button>
        <div className="grow"><h1>{meta?.titleVi ?? 'Từ vựng'}</h1>{!!words?.length && <p className="nd-sub">{fresh ? `Còn ${fresh} từ mới trong ${words.length} từ` : `Đã học hết ${words.length} từ`}</p>}</div>
        {meta && <span className="lvl">{meta.level}</span>}
      </header>
      {!words && <div className="skeletons" aria-label="Đang tải"><i /><i /><i /></div>}
      {words?.length === 0 && <FinishCard art="cat-pout" celebrate={false} title="Chưa mở được bộ từ" sub="Kiểm tra mạng rồi quay lại, hoặc học câu của chủ đề này trước." />}
      <ul className="word-list">
        {words?.map(w => {
          const card = byId.get(w.id), level = card?.level ?? 0
          return (
            <li key={w.id}>
              <button type="button" className="word-main" onClick={() => void speak(w.word)} aria-label={`Nghe ${w.word}`}>
                <span className="wd-emoji sm" aria-hidden="true">{w.emoji}</span>
                <span className="grow"><strong lang="en">{w.word}</strong> <em>{w.ipa}</em><span>{w.vi}</span>{level > 0 && !card?.known && <LevelDots level={level} />}</span>
              </button>
              {(level === 0 || card?.known) && (
                <button type="button" className={`chip${card?.known ? ' on' : ''}`} aria-pressed={!!card?.known} aria-label={card?.known ? `Bỏ đánh dấu đã biết ${w.word}` : `Đánh dấu đã biết ${w.word}`} onClick={() => void toggleKnown(w, card)}>
                  {card?.known && <Icon name="check" size={16} />}Biết rồi
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {!!words?.length && (
        <div className="sticky-bottom"><button type="button" className="btn primary block" onClick={() => navigate(`/vocab/${situationId}/learn`)}>{fresh ? 'Học từ mới' : 'Luyện lại từ còn yếu'}</button></div>
      )}
    </main>
  )
}
