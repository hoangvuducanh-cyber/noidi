import { mascotSrc } from '../../core/Mascot'
import type { DayPart } from './homeHelpers'

const Cloud = ({ className }: { className: string }) => (
  <svg className={`sc-cloud ${className}`} viewBox="0 0 120 56" aria-hidden="true">
    <path d="M22 50C9 50 4 42 6 34c2-7 9-10 15-9C22 13 32 6 43 7c8 1 13 5 16 11 5-5 12-7 19-4 6 2 9 7 10 12 11-2 22 3 24 12 2 8-5 12-14 12z" />
  </svg>
)

/** Tiểu Vân rides her sword above the mountains; the light follows the real time of day. */
export default function Scene({ part }: { part: DayPart }) {
  return (
    <div className={`scene ${part}`} aria-hidden="true">
      <div className="sc-sun" />
      <Cloud className="far" />
      <svg className="sc-hills back" viewBox="0 0 560 170" preserveAspectRatio="xMidYMax slice">
        <path d="M-10 170V96l44-52c7-8 14-8 20 0l30 38 38-60c8-12 18-12 26 0l44 66 30-34c7-8 15-8 22 0l40 46 52-74c8-11 17-11 25 0l48 70 32-38c7-8 15-8 22 0l107 92z" />
        <path className="snow" d="M124 48l12-19c8-12 14-12 22 0l13 19-10 8-12-8-12 9zM322 52l14-20c8-11 14-11 22 0l14 21-12 6-12-9-13 9z" />
      </svg>
      <svg className="sc-hills front" viewBox="0 0 560 120" preserveAspectRatio="xMidYMax slice">
        <path d="M-10 120V74c50-34 96-34 150-6 46-32 106-36 158-2 52-30 104-28 150 4 40-20 78-20 122 4v46z" />
        <g className="pines"><path d="M44 74l11-24 11 24zM60 82l9-20 9 20zM474 78l12-27 12 27zM494 86l9-19 9 19z" /></g>
      </svg>
      <Cloud className="near" />
      <img className="sc-hero" src={mascotSrc('van-sword')} width={190} height={190} alt="" draggable={false} />
      <Cloud className="front" />
    </div>
  )
}
