import { Navigate } from 'react-router-dom'

// Placeholder until the Ôn vàng hub lands: go straight to the review session.
export default function Review() {
  return <Navigate to="/learn/review" replace />
}
