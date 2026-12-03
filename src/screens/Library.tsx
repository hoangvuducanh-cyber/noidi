import { useState } from 'react'
import './vocab/vocab.css'
import './learn/learn.css'
import './listen/listen.css'
import VocabHome from './vocab/VocabHome'
import DeckList from './learn/DeckList'
import VideoList from './listen/VideoList'
import ReadingList from './read/ReadingList'
import {
  LIBRARY_TABS,
  type LibraryTab,
  loadLibraryTab,
  saveLibraryTab,
} from './library/libraryHelpers'
import './library/library.css'

const iconSrc = (name: string) => `${import.meta.env.BASE_URL}icons/${name}.png`

export default function Library() {
  const [tab, setTab] = useState<LibraryTab>(() => loadLibraryTab())

  function selectTab(next: LibraryTab) {
    setTab(next)
    saveLibraryTab(next)
  }

  return (
    <div className="page stack" style={{ gap: 16 }}>
      <header className="lib-header">
        <div className="lib-title-row">
          <div>
            <span className="label">KHO BÍ KÍP</span>
            <h1>Thư viện</h1>
          </div>
          <img src={iconSrc('library')} width={30} height={30} alt="" draggable={false} />
        </div>

        <div className="lib-segmented" role="tablist" aria-label="Mục thư viện">
          {LIBRARY_TABS.map(item => {
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`lib-tab-${item.id}`}
                aria-selected={active}
                aria-controls={`lib-panel-${item.id}`}
                className={`lib-seg-btn ${active ? 'on' : ''}`}
                onClick={() => selectTab(item.id)}
              >
                <img
                  className="lib-seg-ico"
                  src={iconSrc(item.icon)}
                  width={16}
                  height={16}
                  alt=""
                  draggable={false}
                />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </header>

      <div
        id={`lib-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`lib-tab-${tab}`}
        className="lib-panel"
      >
        {tab === 'vocab' && <VocabHome />}
        {tab === 'learn' && <DeckList />}
        {tab === 'listen' && <VideoList />}
        {tab === 'read' && <ReadingList embedded />}
      </div>
    </div>
  )
}
