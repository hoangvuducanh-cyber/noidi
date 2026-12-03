export type LibraryTab = 'vocab' | 'learn' | 'listen' | 'read'

export const LIBRARY_TABS: ReadonlyArray<{ id: LibraryTab; label: string; icon: string }> = [
  { id: 'vocab', label: 'Từ vựng', icon: 'sparkle' },
  { id: 'learn', label: 'Câu', icon: 'chat' },
  { id: 'listen', label: 'Nghe', icon: 'play' },
  { id: 'read', label: 'Đọc', icon: 'read' },
]

const STORAGE_KEY = 'noidi.library.tab'

function isLibraryTab(v: string | null): v is LibraryTab {
  return v === 'vocab' || v === 'learn' || v === 'listen' || v === 'read'
}

export function loadLibraryTab(
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): LibraryTab {
  if (!storage) return 'vocab'
  try {
    const raw = storage.getItem(STORAGE_KEY)
    return isLibraryTab(raw) ? raw : 'vocab'
  } catch {
    return 'vocab'
  }
}

export function saveLibraryTab(
  tab: LibraryTab,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return
  try {
    storage.setItem(STORAGE_KEY, tab)
  } catch {
    // Ignore restricted storage environments
  }
}
