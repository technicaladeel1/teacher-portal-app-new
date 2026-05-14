'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BookOpen } from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const router = useRouter()

  const doLogin = () => {
    setMessage('Processing...')
    
    // Demo credentials
    if (email === 'teacher@example.com' && password === 'demo123') {
      try {
        // Store session
        const session = {
          id: 'demo-teacher-001',
          email: 'teacher@example.com',
          name: 'Mr. Johnson',
          loginTime: new Date().toISOString(),
        }
        localStorage.setItem('teacher_session', JSON.stringify(session))
        setMessage('✓ Login successful! Redirecting...')
        
        // Wait a bit then redirect
        setTimeout(() => {
          window.location.href = '/dashboard'
        }, 800)
      } catch (e) {
        setMessage('✗ Error: ' + String(e))
      }
    } else {
      setMessage('✗ Invalid credentials. Use: teacher@example.com / demo123')
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="bg-indigo-600 text-white p-3 rounded-full">
              <BookOpen size={32} />
            </div>
          </div>
          <CardTitle className="text-2xl">Teacher Portal</CardTitle>
          <CardDescription>Sign in to access your teaching materials</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium">Email</label>
            <Input
              type="email"
              placeholder="teacher@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          
          <div>
            <label className="text-sm font-medium">Password</label>
            <Input
              type="password"
              placeholder="demo123"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button
            onClick={doLogin}
            className="w-full bg-indigo-600 hover:bg-indigo-700"
          >
            Sign In
          </Button>

          {message && (
            <div className={`text-center text-sm font-medium p-2 rounded ${
              message.includes('✓') ? 'bg-green-100 text-green-800' : 
              message.includes('✗') ? 'bg-red-100 text-red-800' : 
              'bg-blue-100 text-blue-800'
            }`}>
              {message}
            </div>
          )}

          <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-xs font-medium text-gray-700 mb-2">Demo Credentials:</p>
            <p className="text-xs text-gray-600 font-mono">
              Email: teacher@example.com
            </p>
            <p className="text-xs text-gray-600 font-mono">
              Password: demo123
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
