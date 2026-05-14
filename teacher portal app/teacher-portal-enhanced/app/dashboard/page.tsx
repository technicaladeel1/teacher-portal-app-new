'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BookOpen, LogOut, Plus, Search, Trash2, Sparkles, GraduationCap } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Book } from '@/lib/types'
import UploadBookModal from '@/components/UploadBookModal'

export default function DashboardPage() {
  const router = useRouter()
  const [teacher, setTeacher] = useState<any>(null)
  const [books, setBooks] = useState<Book[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [showUploadModal, setShowUploadModal] = useState(false)

  useEffect(() => {
    const session = localStorage.getItem('teacher_session')
    if (!session) { router.push('/login'); return }
    const teacherData = JSON.parse(session)
    setTeacher(teacherData)
    loadBooks(teacherData.id)
  }, [])

  const loadBooks = async (teacherId: string) => {
    try {
      const supabase = createClient()
      const { data } = await supabase
        .from('books')
        .select('*')
        .eq('teacher_id', teacherId)
        .order('created_at', { ascending: false })
      setBooks(data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteBook = async (e: React.MouseEvent, bookId: string) => {
    e.preventDefault()
    if (!confirm('Delete this book and all its topics?')) return
    const supabase = createClient()
    const { data: topics } = await supabase.from('topics').select('id').eq('book_id', bookId)
    if (topics) {
      for (const t of topics) {
        await supabase.from('infographics').delete().eq('topic_id', t.id)
      }
    }
    await supabase.from('topics').delete().eq('book_id', bookId)
    await supabase.from('books').delete().eq('id', bookId)
    if (teacher) loadBooks(teacher.id)
  }

  const filtered = books.filter(b => b.title.toLowerCase().includes(searchQuery.toLowerCase()))

  if (!teacher) return <div className="min-h-screen bg-gray-50" />

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-indigo-500 to-violet-600 text-white p-2 rounded-xl">
              <GraduationCap size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Teacher Portal</h1>
              <p className="text-xs text-gray-500">Welcome back, {teacher.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setShowUploadModal(true)} className="bg-indigo-600 hover:bg-indigo-700 gap-2">
              <Sparkles size={18} /> Upload PDF
            </Button>
            <Button variant="outline" onClick={() => { localStorage.removeItem('teacher_session'); router.push('/login') }} className="gap-2">
              <LogOut size={18} />
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center gap-4 mb-8">
          <div className="flex-1 relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <Input
              placeholder="Search books..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-10 bg-white"
            />
          </div>
          <p className="text-sm text-gray-500">{books.length} book{books.length !== 1 ? 's' : ''}</p>
        </div>

        {loading ? (
          <div className="text-center py-16 text-gray-400">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-20 h-20 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <BookOpen className="text-indigo-300" size={40} />
            </div>
            <h3 className="text-lg font-semibold text-gray-700 mb-2">No books yet</h3>
            <p className="text-gray-400 mb-6 text-sm">Upload a PDF and AI will extract topics automatically</p>
            <Button onClick={() => setShowUploadModal(true)} className="bg-indigo-600 hover:bg-indigo-700 gap-2">
              <Sparkles size={18} /> Upload your first PDF
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map(book => (
              <Link key={book.id} href={`/reader/${book.id}`}>
                <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-lg hover:border-indigo-100 transition-all group">
                  <div className="h-36 bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 flex items-center justify-center relative overflow-hidden">
                    <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(255,255,255,0.1) 10px, rgba(255,255,255,0.1) 11px)' }} />
                    <BookOpen className="text-white/80 group-hover:scale-110 transition-transform" size={48} />
                  </div>
                  <div className="p-5">
                    <h3 className="font-semibold text-gray-900 line-clamp-2 mb-3 leading-snug">{book.title}</h3>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-gray-400">{new Date(book.created_at).toLocaleDateString()}</p>
                      <button
                        onClick={e => handleDeleteBook(e, book.id)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {showUploadModal && (
        <UploadBookModal
          teacherId={teacher.id}
          onClose={() => setShowUploadModal(false)}
          onSuccess={() => { loadBooks(teacher.id); setShowUploadModal(false) }}
        />
      )}
    </div>
  )
}
