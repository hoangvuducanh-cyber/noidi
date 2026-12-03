import { Route, Routes } from 'react-router-dom'
import ArticleReader from './read/ArticleReader'
import ReadingList from './read/ReadingList'

export default function Read() {
  return (
    <Routes>
      <Route index element={<ReadingList />} />
      <Route path=":id" element={<ArticleReader />} />
    </Routes>
  )
}
