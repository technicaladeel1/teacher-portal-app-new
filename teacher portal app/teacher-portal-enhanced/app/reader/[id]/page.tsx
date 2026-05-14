'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ChevronLeft, Plus, Trash2, Play, Menu, X, BookOpen } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Book, Topic } from '@/lib/types'
import TopicList from '@/components/TopicList'
import TopicDetailsPanel from '@/components/TopicDetailsPanel'

export default function ReaderPage() {
  const router = useRouter()
  const params = useParams()
  const bookId = params.id as string

  const [book, setBook] = useState<Book | null>(null)
  const [topics, setTopics] = useState<Topic[]>([])
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null)
  const [newTopicTitle, setNewTopicTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [teacher, setTeacher] = useState<any>(null)

  useEffect(() => {
    const session = localStorage.getItem('teacher_session')
    if (!session) { router.push('/login'); return }
    setTeacher(JSON.parse(session))
    loadBook(bookId)
    loadTopics(bookId)
  }, [bookId])

  const loadBook = async (id: string) => {
    const supabase = createClient()
    const { data } = await supabase.from('books').select('*').eq('id', id).single()
    setBook(data)
  }

  const loadTopics = async (id: string) => {
    const supabase = createClient()
    const { data } = await supabase.from('topics').select('*').eq('book_id', id).order('order_index')
    setTopics(data || [])
    if (data && data.length > 0) setSelectedTopic(data[0])
    setLoading(false)
  }

  const handleAddTopic = async () => {
    if (!newTopicTitle.trim() || !book) return
    const supabase = createClient()
    const { data } = await supabase
      .from('topics')
      .insert({ book_id: book.id, title: newTopicTitle.trim(), order_index: topics.length })
      .select()
      .single()
    if (data) {
      setTopics([...topics, data])
      setSelectedTopic(data)
    }
    setNewTopicTitle('')
  }

  const handleDeleteTopic = async (topicId: string) => {
    if (!confirm('Delete this topic and its infographic?')) return
    const supabase = createClient()
    await supabase.from('infographics').delete().eq('topic_id', topicId)
    await supabase.from('topics').delete().eq('id', topicId)
    const updated = topics.filter(t => t.id !== topicId)
    setTopics(updated)
    if (selectedTopic?.id === topicId) setSelectedTopic(updated[0] || null)
  }

  if (!teacher || loading) return <div className="h-screen bg-gray-50" />

  if (!book) return (
    <div className="h-screen flex items-center justify-center">
      <div className="text-center">
        <BookOpen className="mx-auto text-gray-300 mb-4" size={48} />
        <p className="text-gray-500 mb-4">Book not found</p>
        <Button onClick={() => router.push('/dashboard')} variant="outline">Back</Button>
      </div>
    </div>
  )

  return (
    <div className="h-screen bg-gray-50 flex flex-col">
      <header className="bg-white border-b border-gray-200 px-5 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard')}>
            <ChevronLeft size={20} />
          </Button>
          <button
            onClick={() => setSidebarOpen(s => !s)}
            className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
          >
            <Menu size={18} />
          </button>
          <h1 className="text-lg font-bold text-gray-900 truncate">{book.title}</h1>
        </div>
        <Button onClick={() => router.push(`/presentation/${book.id}`)} className="bg-red-600 hover:bg-red-700 gap-2 shrink-0">
          <Play size={18} /> Present
        </Button>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        {sidebarOpen && (
          <div className="w-64 shrink-0 bg-white border-r border-gray-200 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-gray-100">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                Topics ({topics.length})
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="Add topic..."
                  value={newTopicTitle}
                  onChange={e => setNewTopicTitle(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddTopic()}
                  className="text-sm h-9"
                />
                <Button size="sm" onClick={handleAddTopic} className="bg-indigo-600 hover:bg-indigo-700 h-9 w-9 p-0 shrink-0">
                  <Plus size={16} />
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <TopicList
                topics={topics}
                selectedTopic={selectedTopic}
                onSelectTopic={setSelectedTopic}
                onDeleteTopic={handleDeleteTopic}
              />
            </div>
          </div>
        )}

        {/* Main */}
        <div className="flex-1 overflow-y-auto p-6">
          {selectedTopic ? (
            <TopicDetailsPanel topic={selectedTopic} onTopicUpdate={() => loadTopics(book.id)} />
          ) : (
            <div className="text-center py-16">
              <p className="text-gray-400">Select or create a topic to get started</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
