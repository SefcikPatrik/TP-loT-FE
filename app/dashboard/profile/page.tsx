"use client"

import { useEffect, useState } from "react"
import { Menu, X, Save } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"
import { getCurrentUser, getUser, updateCurrentUser, updateUser, type DjangoUser } from "@/lib/api/api"


export default function ProfilePage() {
    const [sidebarOpen, setSidebarOpen] = useState(true)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [saved, setSaved] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const [profile, setProfile] = useState<DjangoUser | null>(null)

    useEffect(() => {
        const loadProfile = async () => {
            try {
                setLoading(true)
                setError(null)

                const storedUserId = localStorage.getItem("userId")
                if (!storedUserId) {
                    setError("User ID not found. Please log in again.")
                    return
                }

                try {
                    const user = await getCurrentUser(storedUserId)
                    setProfile(user)
                } catch {
                    const fallbackUser = await getUser(Number(storedUserId))
                    setProfile(fallbackUser)
                }
            } catch (err) {
                console.error("Failed to load user profile", err)
                setError("Failed to load user profile.")
            } finally {
                setLoading(false)
            }
        }

        void loadProfile()
    }, [])

    const handleSaveProfile = async () => {
        if (!profile) return

        const trimmedName = profile.name.trim()
        const trimmedEmail = profile.email.trim()
        const trimmedTimezone = profile.timezone.trim()

        if (!trimmedName) {
            setError("Name is required.")
            return
        }

        if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
            setError("Please enter a valid email address.")
            return
        }

        if (!trimmedTimezone) {
            setError("Timezone is required.")
            return
        }

        try {
            new Intl.DateTimeFormat(undefined, { timeZone: trimmedTimezone })
        } catch {
            setError("Please enter a valid IANA timezone (e.g. Europe/Bratislava).")
            return
        }

        try {
            setSaving(true)
            setError(null)
            setSaved(false)

            const payload = {
                name: trimmedName,
                email: trimmedEmail,
                timezone: trimmedTimezone,
            }

            let updated: DjangoUser
            try {
                updated = await updateCurrentUser(payload)
            } catch {
                updated = await updateUser(profile.id, payload)
            }

            setProfile(updated)
            setSaved(true)
            setTimeout(() => setSaved(false), 3000)
        } catch (err) {
            console.error("Failed to update user profile", err)
            setError("Failed to update profile.")
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="flex h-screen bg-gray-50">
            <SidebarNav isOpen={sidebarOpen} activeTab="profile" />

            <div className="flex-1 flex flex-col overflow-hidden">
                <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className="text-gray-600 hover:text-gray-900"
                        >
                            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900">User Profile</h1>
                            <p className="text-sm text-gray-500">
                                Manage your account settings
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-auto">
                    <div className="p-6 max-w-3xl">
                        {loading ? (
                            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6 text-sm text-gray-600">
                                Loading profile...
                            </div>
                        ) : error ? (
                            <div className="bg-white rounded-lg border border-red-200 shadow-sm p-6 text-sm text-red-600">
                                {error}
                            </div>
                        ) : !profile ? (
                            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6 text-sm text-gray-600">
                                User not found.
                            </div>
                        ) : (
                            <div className="space-y-6">
                                <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
                                    <h2 className="text-lg font-bold text-gray-900 mb-4">
                                        Personal Information
                                    </h2>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Full Name
                                            </label>
                                            <input
                                                type="text"
                                                value={profile.name}
                                                onChange={(e) =>
                                                    setProfile({
                                                        ...profile,
                                                        name: e.target.value,
                                                    })
                                                }
                                                maxLength={128}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                                            />
                                        </div>

                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Email
                                            </label>
                                            <input
                                                type="email"
                                                value={profile.email}
                                                onChange={(e) =>
                                                    setProfile({
                                                        ...profile,
                                                        email: e.target.value,
                                                    })
                                                }
                                                maxLength={254}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                                            />
                                        </div>

                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Timezone
                                            </label>
                                            <input
                                                type="text"
                                                value={profile.timezone}
                                                onChange={(e) =>
                                                    setProfile({
                                                        ...profile,
                                                        timezone: e.target.value,
                                                    })
                                                }
                                                maxLength={64}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                                                placeholder="e.g. Europe/Bratislava"
                                            />
                                        </div>

                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Last Login
                                            </label>
                                            <input
                                                type="text"
                                                value={
                                                    profile.last_login
                                                        ? new Date(profile.last_login).toLocaleString()
                                                        : "Never"
                                                }
                                                disabled
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 cursor-not-allowed"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex justify-end">
                                        <button
                                            onClick={handleSaveProfile}
                                            disabled={saving}
                                            className="px-6 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors flex items-center gap-2 disabled:opacity-70"
                                        >
                                            <Save size={18} />
                                            {saving ? "Saving..." : "Save Changes"}
                                        </button>
                                    </div>

                                    {saved && (
                                        <p className="text-sm text-green-600 font-medium mt-2">
                                            Profile updated successfully!
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
