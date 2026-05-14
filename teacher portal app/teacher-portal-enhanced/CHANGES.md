# Teacher Portal — Enhanced Version

## What's New

### 1. PDF Upload & Topic Extraction (AI-Powered)
- Upload any PDF book via the dashboard
- Text is extracted from the PDF using `pdfjs-dist` (first 15 pages)
- Claude AI (`claude-sonnet-4-20250514`) analyzes the content and extracts 4–12 relevant topics
- Topics are automatically saved to Supabase
- New API route: `POST /api/extract-topics`

### 2. Topic Database
- All topics stored in Supabase `topics` table with `book_id`, `title`, `order_index`
- Topics can be manually added, reordered, and deleted
- Each topic links to one infographic image

### 3. Image Upload & Storage
- Upload infographic images per topic (PNG, JPG, GIF — up to 20MB)
- Images stored in Vercel Blob with private access
- Served through `GET /api/image?pathname=...` proxy
- In-reader fullscreen image preview with click-to-expand

### 4. Fullscreen Classroom Presentation Mode
- Immersive dark presentation view at `/presentation/[bookId]`
- Keyboard navigation: Arrow keys to go forward/back, F for fullscreen, Esc to exit
- Native Fullscreen API (`requestFullscreen`) for true projector mode
- Animated transitions between topics (Framer Motion)
- Dot progress indicators
- Topics without infographics show a placeholder

### 5. Permanent Data Storage
- All data stored in Supabase (books, topics, infographics)
- PDFs stored in Vercel Blob (private)
- Images stored in Vercel Blob (private, served via proxy)
- Sessions stored in localStorage

## Setup

1. Copy `.env.example` to `.env.local` and fill in your keys
2. Run `pnpm install`
3. Set up Supabase tables (see README.md)
4. Run `pnpm dev`

## Environment Variables Required
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `BLOB_READ_WRITE_TOKEN`
- `ANTHROPIC_API_KEY` ← new, for topic extraction
