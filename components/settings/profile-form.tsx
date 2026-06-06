"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { toast } from "sonner"
import { updateProfile, getCloudinarySignatureAction, updateAvatarUrl, syncOAuthAvatar } from "@/actions/profile"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Camera, Sparkles, RefreshCw } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface ProfileFormProps {
  user: {
    name: string | null
    email: string
    image: string | null
    oauthImage: string | null
    timezone: string
  }
}

export function ProfileForm({ user }: ProfileFormProps) {
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [currentAvatar, setCurrentAvatar] = useState<string | null>(user.image)
  const [isDragging, setIsDragging] = useState(false)
  const [timezone, setTimezone] = useState(user.timezone)
  const timezones = Intl.supportedValuesOf("timeZone")

  async function handleSubmit(formData: FormData) {
    setLoading(true)

    try {
      const result = await updateProfile(formData)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success("Profile updated successfully.")
    } catch {
      toast.error("Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      await handleFileChange(files[0])
    }
  }

  const handleFileChange = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("File must be an image.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be smaller than 5MB.")
      return
    }

    setUploading(true)
    const previewUrl = URL.createObjectURL(file)
    setCurrentAvatar(previewUrl) // Optimistic UI update

    try {
      // 1. Get presigned upload signature
      const sigRes = await getCloudinarySignatureAction()
      if (!sigRes.success || !sigRes.data) {
        throw new Error(sigRes.error || "Failed to initialize upload.")
      }
      
      const { timestamp, signature, cloudName, apiKey, transformation, folder } = sigRes.data
      
      // 2. Upload directly to Cloudinary
      const uploadData = new FormData()
      uploadData.append("file", file)
      uploadData.append("api_key", apiKey)
      uploadData.append("timestamp", timestamp)
      uploadData.append("signature", signature)
      uploadData.append("folder", folder)
      uploadData.append("transformation", transformation)
      
      const cloudinaryRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        body: uploadData,
      })
      
      if (!cloudinaryRes.ok) {
        throw new Error("Failed to upload image to Cloudinary.")
      }
      
      const cloudinaryData = await cloudinaryRes.json()
      
      // 3. Save the new URL to our database
      const saveRes = await updateAvatarUrl(cloudinaryData.secure_url)
      
      if (saveRes.success && saveRes.data?.imageUrl) {
        setCurrentAvatar(saveRes.data.imageUrl)
        toast.success("Profile picture updated successfully!")
      } else {
        throw new Error(saveRes.error || "Failed to save avatar URL.")
      }
    } catch (err) {
      setCurrentAvatar(user.image) // Revert on failure
      toast.error(err instanceof Error ? err.message : "Something went wrong. Please try again.")
    } finally {
      setUploading(false)
    }
  }

  const handleSyncOAuth = async () => {
    setSyncing(true)
    try {
      const res = await syncOAuthAvatar()
      if (res.success) {
        if (res.data?.imageUrl) {
          setCurrentAvatar(res.data.imageUrl)
          toast.success("Avatar synchronized with connected account!")
        }
      } else {
        toast.error(res.error)
      }
    } catch {
      toast.error("Something went wrong. Please try again.")
    } finally {
      setSyncing(false)
    }
  }

  const initials = (user.name ?? user.email ?? "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <Card className="border border-white/[0.04] bg-[#0a0a0b] overflow-hidden relative">
      <CardHeader>
        <CardTitle>Profile Settings</CardTitle>
        <CardDescription>
          Update your profile information.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Interactive Profile Photo Management Block */}
        <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-white/[0.04] mb-6">
          {/* Circular Upload Dropzone */}
          <div className="relative shrink-0">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cn(
                "relative group cursor-pointer rounded-full p-1 transition-all duration-300 select-none",
                isDragging ? "ring-2 ring-primary ring-offset-4 ring-offset-[#0a0a0b] bg-primary/10 scale-105" : "hover:scale-[1.02]"
              )}
              onClick={() => document.getElementById("avatar-input")?.click()}
            >
              <Avatar className="size-24 border border-white/10 group-hover:border-primary/50 transition-all duration-300">
                {currentAvatar && <AvatarImage src={currentAvatar} className="object-cover" />}
                <AvatarFallback className="text-xl font-bold bg-[#141416] text-white">{initials}</AvatarFallback>
              </Avatar>
              
              <div className="absolute inset-1 bg-black/60 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <Camera className="size-6 text-white mb-1 animate-pulse" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-white">Upload</span>
              </div>
            </div>

            {uploading && (
              <div className="absolute -bottom-1 -right-1 bg-black/80 border border-white/10 rounded-full p-1.5 shadow-lg">
                <RefreshCw className="size-3.5 text-primary animate-spin" />
              </div>
            )}
          </div>

          <div className="flex-1 text-center sm:text-left space-y-3 w-full">
            <input
              type="file"
              id="avatar-input"
              className="hidden"
              accept="image/png, image/jpeg, image/webp"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFileChange(e.target.files[0])
                }
              }}
            />

            {user.oauthImage && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={syncing}
                onClick={handleSyncOAuth}
                className="h-8 text-xs font-semibold bg-white/[0.04] text-white hover:bg-white/[0.08] hover:text-white"
              >
                {syncing ? (
                  <>
                    <RefreshCw className="size-3 mr-1.5 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3 mr-1.5 text-primary animate-pulse" />
                    Sync with Connected Account
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        <form action={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              defaultValue={user.name ?? ""}
              placeholder="Your name"
              maxLength={100}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              value={user.email}
              disabled
              readOnly
              tabIndex={-1}
              className="cursor-not-allowed text-muted-foreground/60 bg-[#0e0e10]/30"
            />
            <p className="text-xs text-muted-foreground">
              Email cannot be changed.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="timezone">Timezone</Label>
            <input type="hidden" name="timezone" value={timezone} />
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger id="timezone">
                <SelectValue placeholder="Select timezone" />
              </SelectTrigger>
              <SelectContent>
                {timezones.map((tz) => (
                  <SelectItem key={tz} value={tz}>
                    {tz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Used for tracking off-hours coding and resetting your daily streak.
            </p>
          </div>
          <Button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
