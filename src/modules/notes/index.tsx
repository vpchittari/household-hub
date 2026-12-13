import { Route, Routes } from 'react-router-dom'
import { GoingShoppingScreen } from './GoingShopping'
import { NoteDetailScreen } from './NoteDetail'
import { NotesScreen } from './NotesScreen'

/** The Notes tab owns everything under /notes. */
export default function NotesModule() {
  return (
    <Routes>
      <Route index element={<NotesScreen />} />
      <Route path="shopping" element={<GoingShoppingScreen />} />
      <Route path=":noteId" element={<NoteDetailScreen />} />
    </Routes>
  )
}
