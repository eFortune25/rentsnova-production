import { Link } from "react-router-dom";
import { Mail, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { useState } from "react";

export function EmailConfirmationPage() {
  const { user, logout } = useAuth();
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  // Get email from user or sessionStorage fallback
  const userEmail = user?.email ||
    (typeof window !== 'undefined' ? sessionStorage.getItem('pendingEmailAddress') : null);

  const handleResendEmail = async () => {
    if (!userEmail) return;

    setIsResending(true);
    setResendMessage("");

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: userEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setResendMessage(`Error: ${error.message}`);
      } else {
        setResendMessage("Confirmation email sent! Please check your inbox.");
      }
    } catch (err) {
      setResendMessage("Failed to resend email. Please try again.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 to-white p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary">
            <span className="text-primary-foreground font-bold text-lg">R</span>
          </div>
          <span className="font-bold text-2xl">
            Rents<span className="text-primary">Nova</span>
          </span>
        </Link>

        <Card className="border-0 shadow-xl">
          <CardHeader className="space-y-1 text-center">
            <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Mail className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">Check Your Email</CardTitle>
            <CardDescription>
              We've sent a confirmation link to
            </CardDescription>
            {userEmail && (
              <p className="font-semibold text-foreground">{userEmail}</p>
            )}
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center text-sm text-muted-foreground space-y-2">
              <p>
                Click the link in the email to verify your account and get started with RentsNova.
              </p>
              <p>
                The link will expire in 24 hours.
              </p>
            </div>

            {resendMessage && (
              <div className={`p-3 text-sm rounded-lg text-center ${
                resendMessage.startsWith("Error")
                  ? "text-destructive bg-destructive/10"
                  : "text-green-700 bg-green-50"
              }`}>
                {resendMessage}
              </div>
            )}

            <div className="space-y-3">
              <Button
                variant="outline"
                className="w-full"
                onClick={handleResendEmail}
                disabled={isResending}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isResending ? "animate-spin" : ""}`} />
                {isResending ? "Sending..." : "Resend Confirmation Email"}
              </Button>

              <Button
                variant="ghost"
                className="w-full"
                onClick={logout}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Sign Out & Try Again
              </Button>
            </div>

            <div className="text-center text-xs text-muted-foreground">
              <p>
                Didn't receive the email? Check your spam folder or{" "}
                <button
                  onClick={handleResendEmail}
                  className="text-primary hover:underline"
                  disabled={isResending}
                >
                  request a new one
                </button>
                .
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
