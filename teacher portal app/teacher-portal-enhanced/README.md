# Teacher Portal Web App

A modern, interactive web application designed for teachers to manage educational materials, create topics, upload infographics, and conduct classroom presentations.

## Features

### 1. **Authentication**
- Simple demo login system with hardcoded credentials
- Email: `teacher@example.com`
- Password: `demo123`
- Session management using localStorage

### 2. **Library Management**
- Upload PDF books for organization
- Search books by title
- Responsive grid layout for book display
- Dashboard view of all uploaded books

### 3. **Content Organization**
- Create topics/chapters within books
- Drag-and-drop topic management
- Manual topic creation and ordering
- Delete topics with confirmation

### 4. **Infographic Upload System**
- Upload and save infographic images for each topic
- Replace existing infographics
- Private storage using Vercel Blob
- Persistent storage in Supabase

### 5. **Presentation Mode**
- Full-screen presentation interface
- Keyboard navigation (Arrow keys)
- Smooth Framer Motion animations between topics
- Clean, classroom-ready design
- Full-screen image viewing
- Mobile-optimized controls

### 6. **Search Functionality**
- Global search across all books and topics
- Real-time search results
- Filter books and topics
- Dedicated search page

### 7. **Responsive Design**
- Mobile-first approach
- Tablet and desktop optimized
- Touch-friendly interface on mobile
- Sidebar toggle for mobile devices
- Adaptive typography and spacing

## Tech Stack

### Frontend
- **Framework**: Next.js 16 with App Router
- **UI Components**: shadcn/ui
- **Styling**: Tailwind CSS
- **Animations**: Framer Motion
- **Icons**: Lucide React

### Backend
- **Database**: Supabase PostgreSQL
- **File Storage**: Vercel Blob (Private)
- **API Routes**: Next.js API Routes
- **Authentication**: Session-based (demo)

### Key Libraries
- `@supabase/supabase-js` - Database client
- `@supabase/ssr` - Server-side Supabase integration
- `@vercel/blob` - File upload and storage
- `framer-motion` - Animations
- `lucide-react` - Icons

## Getting Started

### Prerequisites
- Node.js 18+ and pnpm
- Supabase project account
- Vercel account for Blob storage

### Installation

1. Clone or import the project
2. Install dependencies:
   ```bash
   pnpm install
   ```

3. Set up environment variables in `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_key
   BLOB_READ_WRITE_TOKEN=your_blob_token
   ```

4. Initialize the database schema (Supabase SQL Editor):
   ```sql
   -- Create tables as defined in the schema
   -- Run the SQL from app/api/demo-data or contact setup
   ```

5. Start the development server:
   ```bash
   pnpm dev
   ```

6. Open [http://localhost:3000](http://localhost:3000)

## Database Schema

### Tables
- **teachers**: Teacher profiles and metadata
- **books**: PDF books uploaded by teachers
- **topics**: Topics/chapters within books
- **infographics**: Images uploaded for each topic

### Relationships
- Teachers → Books (one-to-many)
- Books → Topics (one-to-many)
- Topics → Infographics (one-to-one)

## Usage

### For Teachers

1. **Login**
   - Use demo credentials to access the portal

2. **Upload Books**
   - Click "Upload Book" on the dashboard
   - Select a PDF file and provide a title
   - Book appears in your library

3. **Manage Topics**
   - Open a book to see the reader interface
   - Create topics in the sidebar
   - Organize topics in the order you prefer

4. **Add Infographics**
   - Select a topic from the sidebar
   - Click "Upload Infographic" in the details panel
   - Upload or replace images as needed

5. **Present**
   - Click "Start Presentation" to enter presentation mode
   - Use arrow keys or buttons to navigate topics
   - Click on infographics for full-screen view
   - Press Escape to exit full-screen

6. **Search**
   - Use "Global Search" to find books and topics
   - Search results link directly to resources

## File Structure

```
/app
  /api
    /image - Serve private blob images
    /search - Search API endpoint
    /demo-data - Generate demo content
  /login - Login page
  /dashboard - Main dashboard
  /reader/[id] - PDF reader with topics
  /presentation/[id] - Presentation mode
  /search - Global search page
/components
  - UploadBookModal
  - TopicList
  - TopicDetailsPanel
/lib
  - types.ts - TypeScript interfaces
  - supabase/client.ts - Browser client
  - supabase/server.ts - Server client
```

## Features Roadmap

- [ ] PDF parsing for automatic topic extraction
- [ ] Real authentication with email verification
- [ ] Collaboration features
- [ ] Advanced analytics and student engagement tracking
- [ ] Built-in quiz and assessment tools
- [ ] Media library for easy asset management
- [ ] Presentation templates
- [ ] Export presentations as PDFs

## API Routes

### `/api/image`
GET - Serve private blob images with authentication

### `/api/search`
GET - Search books and topics
- Query params: `q` (search query), `type` (books/topics/all)

### `/api/demo-data`
POST - Generate demo data for testing

## Mobile Responsiveness

- **Mobile (< 640px)**: Single column, sidebar overlay, compact controls
- **Tablet (640px - 1024px)**: Two columns, adaptive spacing
- **Desktop (> 1024px)**: Full layout with fixed sidebar, optimized spacing

## Best Practices

1. **Performance**
   - Images are cached with ETags
   - Lazy loading for images
   - Optimized database queries with indexing

2. **Security**
   - Private blob storage for all user uploads
   - Session validation on all protected routes
   - No sensitive data in localStorage

3. **Accessibility**
   - Semantic HTML structure
   - ARIA labels where appropriate
   - Keyboard navigation support
   - Color contrast compliance

## Troubleshooting

### Images not loading
- Check that Vercel Blob token is set correctly
- Verify images were uploaded to the correct storage

### Search not working
- Ensure Supabase connection is active
- Check that books and topics exist in database

### Presentation mode issues
- Try clearing browser cache
- Ensure JavaScript is enabled
- Check browser console for errors

## Support

For issues or feature requests, please contact the development team or check the Vercel documentation for deployment-specific questions.

## License

Created with v0 - Vercel's AI-powered assistant for building web apps
