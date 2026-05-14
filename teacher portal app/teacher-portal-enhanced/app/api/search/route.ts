import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  try {
    const searchQuery = request.nextUrl.searchParams.get('q')
    const type = request.nextUrl.searchParams.get('type') // 'books', 'topics', or 'all'

    if (!searchQuery || searchQuery.trim().length === 0) {
      return NextResponse.json({ results: [] })
    }

    const supabase = await createClient()
    const query = searchQuery.toLowerCase().trim()
    const results: any = {
      books: [],
      topics: [],
    }

    if (type === 'books' || type === 'all') {
      const { data: books, error: booksError } = await supabase
        .from('books')
        .select('id, title, teacher_id, created_at')
        .ilike('title', `%${query}%`)
        .limit(10)

      if (booksError) throw booksError
      results.books = books || []
    }

    if (type === 'topics' || type === 'all') {
      const { data: topics, error: topicsError } = await supabase
        .from('topics')
        .select('id, title, book_id, created_at')
        .ilike('title', `%${query}%`)
        .limit(10)

      if (topicsError) throw topicsError
      results.topics = topics || []
    }

    return NextResponse.json({ results })
  } catch (error) {
    console.error('Search error:', error)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
