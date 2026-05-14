import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Create demo teacher
    const { data: teacherData } = await supabase
      .from('teachers')
      .insert({
        email: 'teacher@example.com',
        name: 'Mr. Johnson',
      })
      .select()
      .maybeSingle()

    if (!teacherData) {
      return NextResponse.json(
        { message: 'Demo data already exists or teacher created' },
        { status: 200 }
      )
    }

    const teacherId = teacherData.id

    // Create demo books
    const bookTitles = [
      'Biology - Chapter 5: Cellular Respiration',
      'Physics - Chapter 3: Motion and Forces',
      'Chemistry - Chapter 2: Atoms and Molecules',
    ]

    for (const title of bookTitles) {
      const { data: bookData } = await supabase
        .from('books')
        .insert({
          teacher_id: teacherId,
          title,
          pdf_url: 'https://example.com/placeholder.pdf',
          pdf_pathname: null,
        })
        .select()
        .single()

      if (bookData) {
        // Create demo topics for each book
        const topicTitles = ['Introduction', 'Main Concepts', 'Examples', 'Summary']

        topicTitles.forEach((topicTitle, index) => {
          supabase
            .from('topics')
            .insert({
              book_id: bookData.id,
              title: topicTitle,
              order_index: index,
            })
            .select()
            .then(({ data: topicData }) => {
              // Optionally add sample infographics
              if (topicData && topicData[0]) {
                // Can add placeholder infographics here
              }
            })
        })
      }
    }

    return NextResponse.json({
      message: 'Demo data created successfully',
      teacherId,
    })
  } catch (error) {
    console.error('Error creating demo data:', error)
    return NextResponse.json(
      { error: 'Failed to create demo data' },
      { status: 500 }
    )
  }
}
