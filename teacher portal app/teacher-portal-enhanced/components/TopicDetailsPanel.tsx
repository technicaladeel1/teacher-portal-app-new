'use client'

import { useEffect, useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Upload, X, Loader2, ImagePlus, Eye } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { put } from '@vercel/blob'
import type { Topic, Infographic } from '@/lib/types'

interface Props {
  topic: Topic
  onTopicUpdate: () => void
}

export default function TopicDetailsPanel({ topic, onTopicUpdate }: Props) {
  const [infographic, setInfographic] = useState<Infographic | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setLoading(true)
    setError('')
    loadInfographic()
  }, [topic.id])

  const loadInfographic = async () => {
    try {
      const supabase = createClient()
      const { data } = await supabase.from('infographics').select('*').eq('topic_id', topic.id).maybeSingle()
      setInfographic(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('Please select an image file'); return }
    if (file.size > 20 * 1024 * 1024) { setError('Image must be under 20MB'); return }

    setUploading(true)
    setError('')
    try {
      const blob = await put(`infographics/${Date.now()}-${file.name}`, file, { access: 'private' })
      const supabase = createClient()

      if (infographic) {
        await supabase.from('infographics').update({ image_url: blob.url, image_pathname: blob.pathname, updated_at: new Date().toISOString() }).eq('id', infographic.id)
      } else {
        const { data } = await supabase.from('infographics').insert({ topic_id: topic.id, image_url: blob.url, image_pathname: blob.pathname }).select().single()
        if (data) setInfographic(data)
      }
      await loadInfographic()
      onTopicUpdate()
    } catch (err: any) {
      setError(err.message || 'Upload failed')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleDelete = async () => {
    if (!infographic || !confirm('Delete this infographic?')) return
    setUploading(true)
    try {
      const supabase = createClient()
      await supabase.from('infographics').delete().eq('id', infographic.id)
      setInfographic(null)
      onTopicUpdate()
    } catch {
      setError('Failed to delete')
    } finally {
      setUploading(false)
    }
  }

  const imgSrc = infographic?.image_pathname
    ? `/api/image?pathname=${encodeURIComponent(infographic.image_pathname)}`
    : null

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-1">{topic.title}</h2>
        <p className="text-sm text-gray-500">Upload an infographic to display during classroom presentations</p>
      </div>

      {error && (
        <div className="mb-5 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center gap-2">
          <X size={16} className="shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-gray-300" size={36} />
        </div>
      ) : infographic && imgSrc ? (
        <div className="space-y-4">
          <div className="relative bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm group">
            <img src={imgSrc} alt={topic.title} className="w-full max-h-[480px] object-contain" />
            <button
              onClick={() => setPreview(true)}
              className="absolute top-4 right-4 bg-black/60 hover:bg-black/80 text-white p-2 rounded-xl opacity-0 group-hover:opacity-100 transition-all"
            >
              <Eye size={18} />
            </button>
          </div>
          <div className="flex gap-3">
            <input ref={inputRef} type="file" accept="image/*" onChange={handleImageUpload} disabled={uploading} className="hidden" />
            <Button onClick={() => inputRef.current?.click()} disabled={uploading} className="flex-1 bg-indigo-600 hover:bg-indigo-700 gap-2">
              <Upload size={18} /> {uploading ? 'Uploading...' : 'Replace Image'}
            </Button>
            <Button onClick={handleDelete} disabled={uploading} variant="outline" className="gap-2 border-red-200 text-red-500 hover:bg-red-50">
              <X size={18} /> Delete
            </Button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => inputRef.current?.click()}
          className="border-2 border-dashed border-indigo-200 rounded-2xl p-14 text-center bg-indigo-50/40 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-all"
        >
          <input ref={inputRef} type="file" accept="image/*" onChange={handleImageUpload} disabled={uploading} className="hidden" />
          <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <ImagePlus className="text-indigo-400" size={32} />
          </div>
          <p className="text-lg font-semibold text-indigo-700 mb-1">{uploading ? 'Uploading...' : 'Upload Infographic'}</p>
          <p className="text-sm text-gray-400">PNG, JPG, GIF · max 20 MB</p>
        </div>
      )}

      {/* Fullscreen preview */}
      {preview && imgSrc && (
        <div onClick={() => setPreview(false)} className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-6">
          <img src={imgSrc} alt={topic.title} className="max-w-full max-h-full rounded-xl" onClick={e => e.stopPropagation()} />
          <button onClick={() => setPreview(false)} className="absolute top-6 right-6 bg-white/10 hover:bg-white/20 text-white p-3 rounded-xl">
            <X size={22} />
          </button>
        </div>
      )}
    </div>
  )
}
