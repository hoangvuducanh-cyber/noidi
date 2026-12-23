import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import DeckList from './learn/DeckList'
import { LIBRARY_TABS, saveLibraryTab, type LibraryTab } from './library/libraryHelpers'
import VideoList from './listen/VideoList'
import ReadingList from './read/ReadingList'
import VocabHome from './vocab/VocabHome'

/** The four shelves. Each has its own address, so going back from a lesson lands on the right one. */
export default function Library({ tab }: { tab: LibraryTab }) {
  const navigate = useNavigate()
  useEffect(() => { saveLibraryTab(tab) }, [tab])
  return (
    <main className="page">
      <h1 className="page-title">Thư viện</h1>
      <div className="seg" role="tablist" aria-label="Mục trong thư viện">
        {LIBRARY_TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => navigate(`/${t.id}`, { replace: true })}>
            <img src={`${import.meta.env.BASE_URL}icons/${t.icon}.webp`} width={26} height={26} alt="" draggable={false} />{t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="lib-panel" key={tab}>
        {tab === 'vocab' && <VocabHome />}
        {tab === 'learn' && <DeckList />}
        {tab === 'listen' && <VideoList />}
        {tab === 'read' && <ReadingList />}
      </div>
    </main>
  )
}
