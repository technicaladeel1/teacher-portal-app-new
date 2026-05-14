'use client'

import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { X, Upload, FileText, Loader2, CheckCircle, Sparkles } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { put } from '@vercel/blob'

interface UploadBookModalProps {
  teacherId: string
  onClose: () => void
  onSuccess: () => void
}

async function extractTextFromPDF(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = async (e) => {
      try {
        if (typeof window !== 'undefined' && (window as any).pdfjsLib) {
          const typedArray = new Uint8Array(e.target?.result as ArrayBuffer)
          const pdf = await (window as any).pdfjsLib.getDocument({ data: typedArray }).promise
          let text = ''
          const maxPages = Math.min(pdf.numPages, 15)
          for (let i = 1; i <= maxPages; i++) {
            const page = await pdf.getPage(i)
            const content = await page.getTextContent()
            text += content.items.map((item: any) => item.str).join(' ') + '\n'
          }
          resolve(text.slice(0, 8000))
        } else {
          resolve('')
        }
      } catch {
        resolve('')
      }
    }
    reader.readAsArrayBuffer(file)
  })
}

export default function UploadBookModal({ teacherId, onClose, onSuccess }: UploadBookModalProps) {
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f && f.type === 'application/pdf') {
      setFile(f)
      if (!title) setTitle(f.name.replace('.pdf', '').replace(/[-_]/g, ' '))
      setError('')
    } else {
      setError('Please select a valid PDF file')
    }
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file || !title.trim()) {
      setError('Please provide a title and select a PDF file')
      return
    }
    setLoading(true)
    setError('')

    try {
      setProgress('Uploading PDF...')
      const blob = await put(`books/${Date.now()}-${file.name}`, file, { access: 'private' })

      const supabase = createClient()
      const { data: book, error: dbError } = await supabase
        .from('books')
        .insert({ teacher_id: teacherId, title: title.trim(), pdf_url: blob.url, pdf_pathname: blob.pathname })
        .select()
        .single()

      if (dbError) throw dbError

      setProgress('Extracting text from PDF...')
      const text = await extractTextFromPDF(file)

      setProgress('AI extracting topics...')
      let topics: string[] = ['Introduction', 'Main Concepts', 'Key Principles', 'Applications', 'Summary']

      try {
        const res = await fetch('/api/extract-topics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, bookTitle: title.trim() }),
        })
        const data = await res.json()
        if (data.topics && Array.isArray(data.topics)) topics = data.topics
      } catch {}

      setProgress('Saving topics to database...')
      await supabase.from('topics').insert(
        topics.map((t, i) => ({ book_id: book.id, title: t, order_index: i }))
      )

      setProgress('Done!')
      setTimeout(() => {
        onSuccess()
        onClose()
      }, 600)
    } catch (err: any) {
      setError(err.message || 'Upload failed')
      setLoading(false)
      setProgress('')
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-indigo-600 to-violet-600">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-lg">
              <Sparkles className="text-white" size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Upload PDF Book</h2>
              <p className="text-indigo-200 text-sm">AI will extract topics automatically</p>
            </div>
          </div>
          <button onClick={() => !loading && onClose()} className="text-white/60 hover:text-white">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleUpload} className="p-6 space-y-5">
          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-700">Book Title</label>
            <Input
              type="text"
              placeholder="e.g. Biology Chapter 5: Cellular Respiration"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={loading}
              className="border-gray-200"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-700">PDF File</label>
            <div
              onClick={() => !loading && fileRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
                file ? 'border-indigo-400 bg-indigo-50' : 'border-gray-300 hover:border-indigo-300 bg-gray-50'
              }`}
            >
              <input ref={fileRef} type="file" accept=".pdf" onChange={handleFileChange} disabled={loading} className="hidden" />
              {file ? (
                <div className="flex items-center gap-3">
                  <FileText className="text-indigo-500 shrink-0" size={28} />
                  <div className="text-left">
                    <p className="font-medium text-gray-800 text-sm">{file.name}</p>
                    <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
                  </div>
                </div>
              ) : (
                <>
                  <Upload className="mx-auto text-gray-400 mb-2" size={36} />
                  <p className="text-sm text-gray-600">Click to select a PDF file</p>
                  <p className="text-xs text-gray-400 mt-1">Topics will be extracted automatically using AI</p>
                </>
              )}
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
          )}

          {progress && (
            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-700 text-sm flex items-center gap-3">
              {progress === 'Done!' ? (
                <CheckCircle size={18} className="text-green-500 shrink-0" />
              ) : (
                <Loader2 size={18} className="animate-spin shrink-0" />
              )}
              {progress}
            </div>
          )}

          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading} className="flex-1">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !file || !title.trim()}
              className="flex-2 bg-indigo-600 hover:bg-indigo-700 gap-2 flex-1"
            >
              {loading ? (
                <><Loader2 size={18} className="animate-spin" /> Processing...</>
              ) : (
                <><Sparkles size={18} /> Upload & Extract</>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
