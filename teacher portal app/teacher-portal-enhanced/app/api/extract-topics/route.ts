import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { text, bookTitle } = await request.json()

    if (!text || !bookTitle) {
      return NextResponse.json({ error: 'Missing text or bookTitle' }, { status: 400 })
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        system: `You are an expert curriculum analyzer. Extract the main topics/chapters from educational text. Return ONLY a JSON array of topic title strings, no other text, no markdown, no explanation. Example: ["Introduction","Main Concepts","Applications"]`,
        messages: [
          {
            role: 'user',
            content: `Book: "${bookTitle}"\n\nText:\n${text.slice(0, 8000)}\n\nExtract 4-12 main topics. Return only a JSON array.`,
          },
        ],
      }),
    })

    const data = await response.json()
    const raw = data.content?.map((c: any) => c.text || '').join('') || '[]'
    const clean = raw.replace(/\`\`\`json|\`\`\`/g, '').trim()

    let topics: string[]
    try {
      topics = JSON.parse(clean)
      if (!Array.isArray(topics)) throw new Error('Not array')
      topics = topics.filter((t: any) => typeof t === 'string').slice(0, 15)
    } catch {
      topics = ['Introduction', 'Main Concepts', 'Key Principles', 'Applications', 'Summary']
    }

    return NextResponse.json({ topics })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Extraction failed', topics: ['Introduction', 'Main Concepts', 'Key Principles', 'Applications', 'Summary'] },
      { status: 200 }
    )
  }
}
