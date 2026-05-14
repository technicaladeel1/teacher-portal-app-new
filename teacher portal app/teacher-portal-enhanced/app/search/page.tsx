'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BookOpen, ChevronLeft, Search } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Book, Topic } from '@/lib/types'

function SearchContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const query = searchParams.get('q') || ''

  const [teacher, setTeacher] = useState<any>(null)
  const [books, setBooks] = useState<Book[]>([])
  const [topics, setTopics] = useState<(Topic & { bookTitle?: string })[]>([])
  const [searchQuery, setSearchQuery] = useState(query)
  const [loading, setLoading] = useState(!!query)

  useEffect(() => {
    const session = localStorage.getItem('teacher_session')
    if (!session) {
      router.push('/login')
      return
    }
    setTeacher(JSON.parse(session))
  }, [router])

  useEffect(() => {
    if (searchQuery.trim().length > 0) {
      performSearch()
    } else {
      setBooks([])
      setTopics([])
    }
  }, [searchQuery])

  const performSearch = async () => {
    setLoading(true)
    try {
      const supabase = createClient()

      // Search books
      const { data: booksData } = await supabase
        .from('books')
        .select('*')
        .ilike('title', `%${searchQuery}%`)
        .limit(20)

      // Search topics with book info
      const { data: topicsData } = await supabase
        .from('topics')
        .select('*, books(title)')
        .ilike('title', `%${searchQuery}%`)
        .limit(20)

      setBooks(booksData || [])
      setTopics(
        (topicsData || []).map((topic: any) => ({
          ...topic,
          bookTitle: topic.books?.title,
        }))
      )
    } catch (error) {
      console.error('Search error:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    router.push(`/search?q=${encodeURIComponent(searchQuery)}`)
  }

  if (!teacher) {
    return <div className="min-h-screen bg-gray-50" />
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/dashboard')}
              className="gap-2"
            >
              <ChevronLeft size={20} />
              Back
            </Button>
          </div>
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 text-gray-400" size={20} />
              <Input
                type="text"
                placeholder="Search books and topics..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                autoFocus
              />
            </div>
          </form>
        </div>
      </header>

      {/* Results */}
      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="text-center py-12">
            <p className="text-gray-600">Searching...</p>
          </div>
        ) : searchQuery.trim().length === 0 ? (
          <div className="text-center py-12">
            <Search className="mx-auto text-gray-400 mb-4" size={48} />
            <p className="text-gray-600">Enter a search query to get started</p>
          </div>
        ) : books.length === 0 && topics.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-600">
              No books or topics found matching &quot;{searchQuery}&quot;
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Books Results */}
            {books.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Books</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {books.map((book) => (
                    <Link key={book.id} href={`/reader/${book.id}`}>
                      <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer">
                        <CardHeader className="pb-3">
                          <div className="w-full h-32 bg-gradient-to-br from-indigo-400 to-indigo-600 rounded-lg mb-4 flex items-center justify-center">
                            <BookOpen className="text-white" size={48} />
                          </div>
                          <CardTitle className="line-clamp-2">{book.title}</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-xs text-gray-500">
                            Created: {new Date(book.created_at).toLocaleDateString()}
                          </p>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Topics Results */}
            {topics.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Topics</h2>
                <div className="space-y-3">
                  {topics.map((topic) => (
                    <Link
                      key={topic.id}
                      href={`/reader/${topic.book_id}#topic-${topic.id}`}
                    >
                      <Card className="hover:shadow-md transition-shadow cursor-pointer">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-lg">{topic.title}</CardTitle>
                          <CardDescription>{topic.bookTitle}</CardDescription>
                        </CardHeader>
                      </Card>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <p className="text-gray-600">Loading...</p>
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  )
}

