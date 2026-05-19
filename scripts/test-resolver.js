import { fileURLToPath, pathToFileURL } from "node:url"
import { dirname, join } from "node:path"
import { existsSync } from "node:fs"

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..")

export async function resolve(specifier, context, nextResolve) {
  let targetUrl = null

  if (specifier === "@sentry/nextjs") {
    targetUrl = pathToFileURL(join(rootDir, "lib", "sentry-mock.ts")).href
  } else if (specifier === "@/lib/auth/helpers") {
    targetUrl = pathToFileURL(join(rootDir, "lib", "auth", "helpers-mock.ts")).href
  } else if (specifier === "@/lib/db") {
    targetUrl = pathToFileURL(join(rootDir, "lib", "db", "db-mock.ts")).href
  } else if (specifier === "@/lib/upstash/redis") {
    targetUrl = pathToFileURL(join(rootDir, "lib", "upstash", "redis-mock.ts")).href
  } else if (specifier.startsWith("@/")) {
    const rel = specifier.slice(2)
    const absPath = join(rootDir, rel)
    
    // Resolve file extension
    const ext = resolveExtension(absPath)
    if (ext) {
      targetUrl = pathToFileURL(absPath + ext).href
    } else {
      // Check for index file
      const indexExt = resolveExtension(join(absPath, "index"))
      if (indexExt) {
        targetUrl = pathToFileURL(join(absPath, "index") + indexExt).href
      }
    }
  } else if (specifier.startsWith(".")) {
    const parentDir = dirname(fileURLToPath(context.parentURL))
    const absPath = join(parentDir, specifier)
    const ext = resolveExtension(absPath)
    if (ext) {
      targetUrl = pathToFileURL(absPath + ext).href
    } else {
      const indexExt = resolveExtension(join(absPath, "index"))
      if (indexExt) {
        targetUrl = pathToFileURL(join(absPath, "index") + indexExt).href
      }
    }
  }

  if (targetUrl) {
    return {
      shortCircuit: true,
      url: targetUrl,
    }
  }

  return nextResolve(specifier, context)
}

function resolveExtension(path) {
  for (const ext of [".ts", ".tsx", ".js", ".jsx", ".json"]) {
    if (existsSync(path + ext)) {
      return ext
    }
  }
  return null
}
