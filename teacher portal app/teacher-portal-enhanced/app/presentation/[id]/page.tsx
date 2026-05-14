'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight, X, Maximize2, Minimize2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import type { Book, Topic, Infographic } from '@/lib/types'

export default function PresentationPage() {
  const router = useRouter()
  const params = useParams()
  const bookId = params.id as string
  const containerRef = useRef<HTMLDivElement>(null)

  const [book, setBook] = useState<Book | null>(null)
  const [topics, setTopics] = useState<Topic[]>([])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [infographic, setInfographic] = useState<Infographic | null>(null)
  const [loading, setLoading] = useState(true)
  const [teacher, setTeacher] = useState<any>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    const session = localStorage.getItem('teacher_session')
    if (!session) { router.push('/login'); return }
    setTeacher(JSON.parse(session))
    loadData()
  }, [bookId])

  useEffect(() => {
    if (topics.length > 0) loadInfographic(topics[currentIdx].id)
  }, [currentIdx, topics])

  useEffect(() => {
    const onFS = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFS)
    return () => document.removeEventListener('fullscreenchange', onFS)
  }, [])

  const loadData = async () => {
    const supabase = createClient()
    const [{ data: b }, { data: t }] = await Promise.all([
      supabase.from('books').select('*').eq('id', bookId).single(),
      supabase.from('topics').select('*').eq('book_id', bookId).order('order_index'),
    ])
    setBook(b)
    setTopics(t || [])
    setLoading(false)
  }

  const loadInfographic = async (topicId: string) => {
    const supabase = createClient()
    const { data } = await supabase.from('infographics').select('*').eq('topic_id', topicId).maybeSingle()
    setInfographic(data)
  }

  const handleNav = useCallback((dir: 'prev' | 'next') => {
    setCurrentIdx(i => dir === 'next' ? Math.min(i + 1, topics.length - 1) : Math.max(i - 1, 0))
  }, [topics.length])

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen()
    } else {
      document.exitFullscreen()
    }
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') handleNav('next')
      if (e.key === 'ArrowLeft') handleNav('prev')
      if (e.key === 'Escape' && !document.fullscreenElement) router.push(`/reader/${bookId}`)
      if (e.key === 'f' || e.key === 'F') toggleFullscreen()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleNav, bookId])

  if (!teacher || loading) return <div className="w-screen h-screen bg-[#09090f]" />

  if (!book || topics.length === 0) {
    return (
      <div className="w-screen h-screen bg-[#09090f] flex items-center justify-center">
        <div className="text-center text-white space-y-4">
          <p className="text-gray-400">No topics to present</p>
          <Button onClick={() => router.push(`/reader/${bookId}`)} className="bg-indigo-600 hover:bg-indigo-700">
            Back to Reader
          </Button>
        </div>
      </div>
    )
  }

  const topic = topics[currentIdx]

  return (
    <div
      ref={containerRef}
      className="w-screen h-screen flex flex-col select-none"
      style={{ background: 'radial-gradient(ellipse at 50% 0%, #1a1040 0%, #09090f 70%)', fontFamily: "'Georgia', serif" }}
    >
      {/* Main stage */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-hidden">
        <div className="w-full max-w-5xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={topic.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className="text-center mb-6"
            >
              <p className="text-indigo-400 text-xs tracking-[4px] uppercase font-sans mb-3">{book.title}</p>
              <h1 className="text-white font-light leading-tight" style={{ fontSize: 'clamp(2rem, 5vw, 4rem)' }}>
                {topic.title}
              </h1>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {infographic ? (
              <motion.div
                key={`img-${infographic.id}`}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.5 }}
                className="bg-white rounded-2xl overflow-hidden mx-auto"
                style={{ boxShadow: '0 0 80px rgba(99,102,241,0.25)', maxWidth: '900px' }}
              >
                <img
                  src={`/api/image?pathname=${encodeURIComponent(infographic.image_pathname || '')}`}
                  alt={topic.title}
                  className="w-full max-h-[55vh] object-contain"
                />
              </motion.div>
            ) : (
              <motion.div
                key="no-img"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center gap-4 mx-auto"
                style={{ height: '45vh', maxWidth: '900px' }}
              >
                <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
                </div>
                <p className="text-white/20 font-sans text-sm">No infographic — add one in the reader</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Dot progress */}
      <div className="flex justify-center gap-2 pb-4">
        {topics.map((_, i) => (
          <div
            key={i}
            onClick={() => setCurrentIdx(i)}
            className="cursor-pointer transition-all duration-300"
            style={{ width: i === currentIdx ? 28 : 8, height: 8, borderRadius: 4, background: i === currentIdx ? '#6366f1' : 'rgba(255,255,255,0.15)' }}
          />
        ))}
      </div>

      {/* Controls */}
      <div
        className="border-t px-6 py-4 flex items-center justify-between gap-4 flex-wrap font-sans"
        style={{ background: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.08)' }}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => handleNav('prev')}
            disabled={currentIdx === 0}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm transition-all"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: currentIdx === 0 ? 'rgba(255,255,255,0.2)' : '#fff', cursor: currentIdx === 0 ? 'default' : 'pointer' }}
          >
            <ChevronLeft size={16} /> Prev
          </button>
          <span className="text-white/40 text-sm min-w-[60px] text-center">{currentIdx + 1} / {topics.length}</span>
          <button
            onClick={() => handleNav('next')}
            disabled={currentIdx === topics.length - 1}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm transition-all"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: currentIdx === topics.length - 1 ? 'rgba(255,255,255,0.2)' : '#fff', cursor: currentIdx === topics.length - 1 ? 'default' : 'pointer' }}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={toggleFullscreen}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm"
            style={{ background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.4)', color: '#a5b4fc', cursor: 'pointer' }}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            {isFullscreen ? 'Exit Full' : 'Fullscreen'} (F)
          </button>
          <button
            onClick={() => router.push(`/reader/${bookId}`)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#f87171', cursor: 'pointer' }}
          >
            <X size={16} /> Exit (Esc)
          </button>
        </div>
      </div>
    </div>
  )
}
