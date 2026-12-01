import { Route, Routes } from 'react-router-dom'
import './listen/listen.css'
import VideoList from './listen/VideoList'
import VideoPlayer from './listen/VideoPlayer'

export default function Listen() {
  return (
    <Routes>
      <Route index element={<VideoList />} />
      <Route path=":id" element={<VideoPlayer />} />
    </Routes>
  )
}
