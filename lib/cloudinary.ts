import { createHash } from "crypto"

/**
 * Uploads a profile picture File to Cloudinary securely using server-side signatures
 * and Cloudinary's native REST API. Resizes and crops to a face-centered 400x400 circle.
 */
export async function generateCloudinarySignature(folder = "axiode-profiles") {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary credentials are not configured in .env.local.")
  }

  const timestamp = Math.floor(Date.now() / 1000).toString()
  const transformation = "w_400,h_400,c_fill,g_face"

  const signatureString = `folder=${folder}&timestamp=${timestamp}&transformation=${transformation}${apiSecret}`
  const signature = createHash("sha1").update(signatureString).digest("hex")

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    transformation,
    folder,
  }
}

export async function uploadToCloudinary(file: File, folder = "axiode-profiles"): Promise<string> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary credentials are not configured in .env.local.")
  }

  const timestamp = Math.floor(Date.now() / 1000).toString()
  const transformation = "w_400,h_400,c_fill,g_face"

  // Cloudinary signatures require sorting the parameters alphabetically, 
  // joining them with '&', and appending the API secret.
  const signatureString = `folder=${folder}&timestamp=${timestamp}&transformation=${transformation}${apiSecret}`
  const signature = createHash("sha1").update(signatureString).digest("hex")

  const body = new FormData()
  body.append("file", file)
  body.append("api_key", apiKey)
  body.append("timestamp", timestamp)
  body.append("signature", signature)
  body.append("folder", folder)
  body.append("transformation", transformation)

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body,
  })

  if (!response.ok) {
    const errorText = await response.text()
    console.error("Cloudinary REST upload failed:", errorText)
    throw new Error(`Upload failed: ${errorText}`)
  }

  const data = await response.json()
  if (!data.secure_url) {
    throw new Error("Secure URL not returned by Cloudinary.")
  }

  return data.secure_url
}
