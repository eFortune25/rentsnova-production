import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showEmailNotConfirmed, setShowEmailNotConfirmed] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const { login, isLoading, isAuthenticated, needsEmailConfirmation, needsProfileCompletion } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  // Redirect authenticated users based on their onboarding state
  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      if (needsEmailConfirmation) {
        navigate('/auth/confirm-email', { replace: true });
      } else if (needsProfileCompletion) {
        navigate('/onboarding/complete-profile', { replace: true });
      } else {
        const pendingTourRequest = sessionStorage.getItem('pendingTourRequest');
        if (pendingTourRequest) {
          navigate('/', { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      }
    }
  }, [isAuthenticated, isLoading, needsEmailConfirmation, needsProfileCompletion, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setShowEmailNotConfirmed(false);
    setResendMessage("");

    if (!email || !password) {
      setError(t("auth.fillAllFields"));
      return;
    }

    const { error: loginError } = await login(email, password);
    if (loginError) {
      // Check if error is related to unconfirmed email
      const errorLower = loginError.toLowerCase();
      if (errorLower.includes("confirm") || errorLower.includes("verified") || errorLower.includes("verify")) {
        console.log("[LoginPage] Email not confirmed - showing resend option");
        setShowEmailNotConfirmed(true);
        setError(""); // Clear generic error
      } else {
        setError(loginError);
      }
      return;
    }

    // Navigation is handled by the useEffect above after user state is updated
  };

  const handleResendConfirmation = async () => {
    if (!email) {
      setResendMessage("Please enter your email address first.");
      return;
    }

    setIsResending(true);
    setResendMessage("");

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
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
            <CardTitle className="text-2xl font-bold">{t("auth.welcomeBack")}</CardTitle>
            <CardDescription>
              {t("auth.enterCredentials")}
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {error && (
                <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
                  {error}
                </div>
              )}

              {showEmailNotConfirmed && (
                <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg space-y-3">
                  <div className="flex items-start gap-3">
                    <Mail className="h-5 w-5 text-orange-600 flex-shrink-0 mt-0.5" />
                    <div className="flex-1 space-y-2">
                      <p className="text-sm font-medium text-orange-900">
                        Email Not Confirmed
                      </p>
                      <p className="text-sm text-orange-700">
                        Your email is not confirmed yet. Please check your inbox and click the confirmation link to continue.
                      </p>
                      {resendMessage && (
                        <p className={`text-sm ${resendMessage.startsWith("Error") ? "text-destructive" : "text-green-700"}`}>
                          {resendMessage}
                        </p>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleResendConfirmation}
                        disabled={isResending || !email}
                        className="w-full"
                      >
                        <RefreshCw className={`h-4 w-4 mr-2 ${isResending ? "animate-spin" : ""}`} />
                        {isResending ? "Sending..." : "Resend Confirmation Email"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">{t("auth.email")}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder={t("auth.emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">{t("auth.password")}</Label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-primary hover:underline font-medium"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder={t("auth.passwordPlaceholder")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-4">
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? t("auth.signingIn") : t("auth.signIn")}
              </Button>
              <p className="text-sm text-muted-foreground text-center">
                {t("auth.noAccount")}{" "}
                <Link to="/signup" className="text-primary hover:underline font-medium">
                  {t("auth.signUp")}
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>

        {/* Demo accounts info */}
        <div className="mt-6 p-4 bg-muted/50 rounded-lg">
          <p className="text-xs text-muted-foreground text-center mb-2 font-medium">
            {t("auth.demoAccounts")}
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <div>landlord@test.com</div>
            <div>tenant@test.com</div>
          </div>
        </div>
      </div>
    </div>
  );
}
