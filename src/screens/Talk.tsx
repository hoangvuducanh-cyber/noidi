import { Route, Routes } from 'react-router-dom'
import './talk/talk.css'
import RoleplaySession from './talk/RoleplaySession'
import TalkHome from './talk/TalkHome'

export default function Talk() {
  return (
    <Routes>
      <Route index element={<TalkHome />} />
      <Route path=":situationId" element={<RoleplaySession />} />
    </Routes>
  )
}
