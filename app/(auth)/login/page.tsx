import { signIn } from "@/lib/auth/config"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function LoginPage() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Welcome to DevPulse</CardTitle>
        <CardDescription>Sign in to track your coding productivity</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={async () => {
          "use server"
          await signIn("github", { redirectTo: "/dashboard" })
        }}>
          <Button type="submit" className="w-full">
            Continue with GitHub
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
