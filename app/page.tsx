"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from "lucide-react"
import {ApiError, loginUser} from "@/lib/api/api";

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setError("")
        const normalizedEmail = email.trim()

        try {
            if (!normalizedEmail || !password) {
                setError("Please enter email and password")
                return
            }

            setIsLoading(true)

            const res = await loginUser({ email: normalizedEmail, password })

            if (res?.detail !== "Login OK") {
                setError("Login failed")
                return
            }

            localStorage.setItem("vh_logged_in", "1")
            localStorage.setItem("vh_user_email", normalizedEmail)

            if (res.id) {
                localStorage.setItem("userId", String(res.id))
            }

            router.push("/dashboard")
        } catch (err: any) {
            if (err instanceof ApiError) {
                const detail = (err.info as any)?.detail
                setError(detail ?? `Request failed (${err.status})`)
            } else {
                setError("Login failed. Please try again.")
            }
        } finally {
            setIsLoading(false)
        }
    }

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center justify-center mb-4 shadow-lg">
          <span className="text-5xl">💧</span>
          </div>
          <h1 className="text-3xl font-bold text-white">VivaHydra</h1>
          <p className="text-gray-300 text-sm mt-1">Smart Irrigation System</p>
        </div>

        <div className="bg-gray-800 border border-gray-700 rounded-lg shadow-lg p-8">
          <h2 className="text-xl font-semibold text-white mb-2">Super User Login</h2>
          <p className="text-gray-300 text-sm mb-6">Access your irrigation dashboard</p>

          <form onSubmit={handleLogin} className="space-y-4">
            {/* Email Input */}
            <div>
              <label className="block text-sm font-medium text-white mb-2">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full px-4 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-600 transition-all"
              />
            </div>

            {/* Password Input */}
            <div>
              <label className="block text-sm font-medium text-white mb-2">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-600 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-900 border border-red-700 rounded-lg p-3 text-sm text-red-200">{error}</div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>

        <div className="text-center mt-8 text-xs text-gray-400">
          <p>&copy; 2025 VivaHydra. All rights reserved.</p>
        </div>
      </div>
    </main>
  )
}
