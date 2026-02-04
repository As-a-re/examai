"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { User, Mail, Lock, Save, ArrowLeft } from "lucide-react"
import Link from "next/link"

export default function TutorProfile() {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    institution: "",
    department: "",
    bio: "",
  })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setPasswordData((prev) => ({ ...prev, [name]: value }))
  }

  // Load profile from API
  useEffect(() => {
    const loadProfile = async () => {
      setError(null)
      setSuccess(null)
      try {
        const res = await fetch('/api/profile', { credentials: 'include' })
        if (!res.ok) throw new Error('Failed to load profile')
        const profile = await res.json()
        const first = (profile?.first_name ?? '').toString()
        const last = (profile?.last_name ?? '').toString()
        const fullName = [first, last].filter(Boolean).join(' ').trim()
        setFormData((prev) => ({
          ...prev,
          fullName,
          email: (profile?.email ?? '').toString(),
        }))
      } catch (e: any) {
        setError(e?.message || 'Could not load profile')
      } finally {
        setLoading(false)
      }
    }
    loadProfile()
  }, [])

  const onSaveProfile = async () => {
    setError(null)
    setSuccess(null)
    setSaving(true)
    try {
      // Split fullName into first/last conservatively
      const parts = (formData.fullName || '').trim().split(/\s+/)
      const first_name = parts.shift() || ''
      const last_name = parts.join(' ')
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ first_name, last_name }),
      })
      if (!res.ok) {
        const msg = await res.text()
        throw new Error(msg || 'Failed to save profile')
      }
      setSuccess('Profile updated')
    } catch (e: any) {
      setError(e?.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <h1 className="text-lg font-bold text-foreground">Settings & Profile</h1>
          <Link href="/tutor/dashboard">
            <Button variant="outline" className="border-border bg-transparent">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Profile Section */}
        <Card className="bg-card border-border p-8 mb-8">
          <h2 className="text-2xl font-bold text-foreground mb-2 flex items-center gap-2">
            <User className="w-6 h-6 text-primary" />
            Profile Information
          </h2>
          <p className="text-muted-foreground mb-8">Update your personal and professional information.</p>

          <div className="space-y-6">
            {loading && (
              <p className="text-sm text-muted-foreground">Loading profile...</p>
            )}
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
            {success && (
              <p className="text-sm text-green-600">{success}</p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Full Name</label>
                <Input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  className="bg-secondary border-border"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Email Address</label>
                <Input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="bg-secondary border-border flex items-center gap-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Phone Number</label>
                <Input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  className="bg-secondary border-border"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Institution</label>
                <Input
                  type="text"
                  name="institution"
                  value={formData.institution}
                  onChange={handleInputChange}
                  className="bg-secondary border-border"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Department</label>
              <Input
                type="text"
                name="department"
                value={formData.department}
                onChange={handleInputChange}
                className="bg-secondary border-border"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Bio</label>
              <textarea
                name="bio"
                value={formData.bio}
                onChange={handleInputChange}
                placeholder="Tell us about yourself..."
                className="w-full p-3 bg-secondary border border-border rounded-lg text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none h-24"
              />
            </div>

            <Button onClick={onSaveProfile} disabled={saving || loading} className="bg-primary hover:bg-primary/90 text-primary-foreground w-full md:w-auto">
              <Save className="w-4 h-4 mr-2" />
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </Card>

        {/* Change Password Section */}
        <Card className="bg-card border-border p-8">
          <h2 className="text-2xl font-bold text-foreground mb-2 flex items-center gap-2">
            <Lock className="w-6 h-6 text-primary" />
            Change Password
          </h2>
          <p className="text-muted-foreground mb-8">Update your password to keep your account secure.</p>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Current Password</label>
              <Input
                type="password"
                name="currentPassword"
                value={passwordData.currentPassword}
                onChange={handlePasswordChange}
                placeholder="••••••••"
                className="bg-secondary border-border"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">New Password</label>
              <Input
                type="password"
                name="newPassword"
                value={passwordData.newPassword}
                onChange={handlePasswordChange}
                placeholder="••••••••"
                className="bg-secondary border-border"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Confirm New Password</label>
              <Input
                type="password"
                name="confirmPassword"
                value={passwordData.confirmPassword}
                onChange={handlePasswordChange}
                placeholder="••••••••"
                className="bg-secondary border-border"
              />
            </div>

            <Button className="bg-primary hover:bg-primary/90 text-primary-foreground w-full md:w-auto">
              <Lock className="w-4 h-4 mr-2" />
              Update Password
            </Button>
          </div>
        </Card>
      </main>
    </div>
  )
}
