import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient()

    // Check if demo teacher exists
    const { data: existingTeacher } = await supabase
      .from('teachers')
      .select('*')
      .eq('email', 'teacher@example.com')
      .single()

    if (!existingTeacher) {
      // Create demo teacher
      const { data: teacher, error: teacherError } = await supabase
        .from('teachers')
        .insert({
          id: 'demo-teacher-001',
          email: 'teacher@example.com',
          name: 'Mr. Johnson',
        })
        .select()
        .single()

      if (teacherError) throw teacherError

      // Create demo book
      const { data: book, error: bookError } = await supabase
        .from('books')
        .insert({
          teacher_id: teacher.id,
          title: 'Introduction to Physics',
          pdf_url: 'https://example.com/physics.pdf',
          pdf_pathname: 'demo/physics.pdf',
        })
        .select()
        .single()

      if (bookError) throw bookError

      // Create demo topics
      const topics = [
        { book_id: book.id, title: 'Chapter 1: Motion and Forces', order_index: 1 },
        { book_id: book.id, title: 'Chapter 2: Energy and Work', order_index: 2 },
        { book_id: book.id, title: 'Chapter 3: Heat and Temperature', order_index: 3 },
      ]

      const { error: topicsError } = await supabase
        .from('topics')
        .insert(topics)

      if (topicsError) throw topicsError

      return NextResponse.json({
        success: true,
        message: 'Demo data initialized successfully',
      })
    }

    return NextResponse.json({
      success: true,
      message: 'Demo data already exists',
    })
  } catch (error) {
    console.error('Initialization error:', error)
    return NextResponse.json(
      { error: 'Failed to initialize demo data' },
      { status: 500 }
    )
  }
}
