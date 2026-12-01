import { Route, Routes } from 'react-router-dom'
import './learn/learn.css'
import './vocab/vocab.css'
import VocabHome from './vocab/VocabHome'
import VocabSession from './vocab/VocabSession'
import VocabTopic from './vocab/VocabTopic'

export default function Vocab() {
  return (
    <Routes>
      <Route index element={<VocabHome />} />
      <Route path=":situationId" element={<VocabTopic />} />
      <Route path=":situationId/learn" element={<VocabSession />} />
    </Routes>
  )
}
