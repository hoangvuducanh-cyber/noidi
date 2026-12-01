export interface YTPlayer {
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void
  playVideo: () => void
  pauseVideo: () => void
  getCurrentTime: () => number
  getPlayerState: () => number
  setPlaybackRate: (rate: number) => void
  destroy: () => void
}

interface YTPlayerOptions {
  videoId: string
  playerVars?: Record<string, string | number>
  events?: {
    onReady?: (event: { target: YTPlayer }) => void
    onStateChange?: (event: { data: number; target: YTPlayer }) => void
    onError?: (event: { data: number }) => void
  }
}

export interface YTNamespace {
  Player: new (element: HTMLElement | string, options: YTPlayerOptions) => YTPlayer
  PlayerState?: {
    ENDED: number
    PLAYING: number
    PAUSED: number
    BUFFERING: number
    CUED: number
  }
}

interface YTWindow extends Window {
  YT?: YTNamespace
  onYouTubeIframeAPIReady?: () => void
}

let apiPromise: Promise<YTNamespace> | null = null

export function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'))
  const w = window as YTWindow
  if (w.YT?.Player) return Promise.resolve(w.YT)
  if (apiPromise) return apiPromise

  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevReady = w.onYouTubeIframeAPIReady
    const timer = window.setTimeout(() => {
      apiPromise = null
      reject(new Error('YouTube IFrame API timeout'))
    }, 10_000)

    w.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer)
      prevReady?.()
      if (w.YT?.Player) resolve(w.YT)
      else {
        apiPromise = null
        reject(new Error('YouTube API unavailable'))
      }
    }

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const s = document.createElement('script')
      s.src = 'https://www.youtube.com/iframe_api'
      s.async = true
      s.onerror = () => {
        window.clearTimeout(timer)
        apiPromise = null
        reject(new Error('Không tải được YouTube'))
      }
      document.head.appendChild(s)
    }
  })

  return apiPromise
}

export const YT_PLAYING = 1
