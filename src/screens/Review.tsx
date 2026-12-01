import { Route, Routes } from 'react-router-dom'
import Games from './games/Games'
import ReviewHub from './review/ReviewHub'

export default function Review() {
  return (
    <Routes>
      <Route index element={<ReviewHub />} />
      <Route path="game/*" element={<Games />} />
    </Routes>
  )
}
