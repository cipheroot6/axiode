"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export function TimezoneProvider() {
  const router = useRouter()

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (!tz) return

      // Read current cookie
      const match = document.cookie.match(new RegExp('(^| )x-timezone=([^;]+)'))
      const currentCookie = match ? match[2] : null

      if (currentCookie !== tz) {
        // Set cookie (expires in 1 year)
        const date = new Date()
        date.setTime(date.getTime() + (365 * 24 * 60 * 60 * 1000))
        document.cookie = `x-timezone=${tz};expires=${date.toUTCString()};path=/;SameSite=Lax`
        
        // Refresh so Server Components pick up the new cookie
        router.refresh()
      }
    } catch (e) {
      console.error("Failed to set timezone cookie:", e)
    }
  }, [router])

  return null
}
