import { Route, Routes } from 'react-router-dom'
import './learn/learn.css'
import DeckList from './learn/DeckList'
import LessonSession from './learn/LessonSession'
import ReviewSession from './learn/ReviewSession'

export default function Learn() {
  return (
    <Routes>
      <Route index element={<DeckList />} />
      <Route path="review" element={<ReviewSession />} />
      <Route path=":id" element={<LessonSession />} />
    </Routes>
  )
}
