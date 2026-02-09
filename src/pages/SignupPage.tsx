import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Building2, User, Briefcase, Mail, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput, validatePassword, MIN_PASSWORD_LENGTH } from "@/components/ui/password-input";
import { supabase } from "@/lib/supabase";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import type { SignupRole } from "@/services";
import { useLanguage } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

export function SignupPage() {
  const [searchParams] = useSearchParams();

  // Get role from URL param (e.g., /signup?role=agent)
  const roleParam = searchParams.get('role');
  const initialRole: SignupRole =
    roleParam === 'agent' ? 'agent' :
    roleParam === 'landlord' ? 'landlord' : 'tenant';

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [role, setRole] = useState<SignupRole>(initialRole);
  const [error, setError] = useState("");
  const [showEmailConfirmation, setShowEmailConfirmation] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState(""); // Store email for confirmation screen
  const [isSubmitting, setIsSubmitting] = useState(false); // Local loading state to avoid unmount
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const { signup } = useAuth(); // Don't use isLoading from AuthContext - it causes component unmount
  const { t } = useLanguage();
  const navigate = useNavigate();

  // Check if user came from tour request
  const tourIntent = searchParams.get('intent') === 'tour';

  // Validate password on change
  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newPassword = e.target.value;
    setPassword(newPassword);
    // Clear error when user starts typing again
    if (passwordError && newPassword.length >= MIN_PASSWORD_LENGTH) {
      setPasswordError("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setPasswordError("");

    if (!fullName || !email || !password) {
      setError(t("auth.fillAllFields"));
      return;
    }

    // Validate password with new 12-character requirement
    const passwordValidationError = validatePassword(password);
    if (passwordValidationError) {
      setPasswordError(passwordValidationError);
      return;
    }

    // Use local isSubmitting state - NOT AuthContext's isLoading
    // This prevents PublicRoute from unmounting this component during signup
    setIsSubmitting(true);

    try {
      const { error: signupError, hasSession } = await signup(email, password, fullName, role);

      if (signupError) {
        setError(signupError);
        setIsSubmitting(false);
        return;
      }

      console.log("[SignupPage] Signup completed:", {
        hasSession,
        email
      });

      // CRITICAL: Handle based on session existence
      if (!hasSession) {
        // No session = Email confirmation is ENABLED
        // Show "Check your email" message inline - DO NOT navigate
        console.log("[SignupPage] ✅ Showing email confirmation message (no session created)");
        setSubmittedEmail(email); // Store email for display
        setShowEmailConfirmation(true);
        // DO NOT call setIsSubmitting(false) - keep state to show confirmation
        // DO NOT navigate anywhere - stay on this page
      } else {
        // Session exists = Email confirmation is DISABLED
        // User can access app immediately
        console.log("[SignupPage] ⚠️ Session exists - redirecting to dashboard (email confirmation disabled)");
        setIsSubmitting(false);
        navigate('/dashboard');
      }
    } catch (err) {
      console.error("[SignupPage] Unexpected error:", err);
      setError("An unexpected error occurred. Please try again.");
      setIsSubmitting(false);
    }
  };

  const handleResendConfirmation = async () => {
    setIsResending(true);
    setResendMessage("");

    // Use submittedEmail (stored after signup) or fall back to email input
    const emailToResend = submittedEmail || email;

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: emailToResend,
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
          {showEmailConfirmation ? (
            // Email confirmation success screen
            <>
              <CardHeader className="space-y-1 text-center">
                <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                  <Mail className="h-8 w-8 text-primary" />
                </div>
                <CardTitle className="text-2xl font-bold">Check Your Email</CardTitle>
                <CardDescription>
                  Account created successfully!
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="text-center text-sm space-y-2">
                  <p className="font-medium">We've sent a confirmation link to:</p>
                  <p className="text-primary font-semibold">{submittedEmail}</p>
                  <p className="text-muted-foreground mt-4">
                    Click the link in the email to verify your account and continue to RentsNova.
                  </p>
                  <p className="text-muted-foreground">
                    The link will expire in 24 hours.
                  </p>
                </div>

                <div className="bg-muted/50 rounded-lg p-4 text-sm space-y-2">
                  <p className="font-medium">Didn't receive the email?</p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>Check your spam or junk folder</li>
                    <li>Make sure {submittedEmail} is correct</li>
                    <li>Wait a few minutes and check again</li>
                  </ul>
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
              </CardContent>
              <CardFooter className="flex flex-col gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2"
                  onClick={handleResendConfirmation}
                  disabled={isResending}
                >
                  <RefreshCw className={`h-4 w-4 ${isResending ? "animate-spin" : ""}`} />
                  {isResending ? "Sending..." : "Resend Confirmation Email"}
                </Button>
                <Link to="/login" className="w-full">
                  <Button variant="ghost" className="w-full gap-2">
                    <ArrowLeft className="h-4 w-4" />
                    Return to Sign In
                  </Button>
                </Link>
              </CardFooter>
            </>
          ) : (
            // Signup form
            <>
              <CardHeader className="space-y-1 text-center">
                <CardTitle className="text-2xl font-bold">{t("auth.createAccount")}</CardTitle>
                <CardDescription>
                  {t("auth.joinRentsNova")}
                </CardDescription>
              </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {error && (
                <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
                  {error}
                </div>
              )}

              {/* Tour Intent Notice */}
              {tourIntent && (
                <div className="p-3 text-sm text-primary bg-primary/10 rounded-lg">
                  Sign up as a <strong>Tenant</strong> to request a tour. After signup, you'll be redirected to complete your tour request.
                </div>
              )}

              {/* Role Selector */}
              <div className="space-y-2">
                <Label>{t("auth.iAmA")}</Label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole("tenant")}
                    className={cn(
                      "flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all",
                      role === "tenant"
                        ? "border-primary bg-primary/5"
                        : "border-muted hover:border-primary/50"
                    )}
                  >
                    <User
                      className={cn(
                        "h-5 w-5",
                        role === "tenant" ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <span
                      className={cn(
                        "text-xs font-medium",
                        role === "tenant" ? "text-primary" : "text-muted-foreground"
                      )}
                    >
                      {t("auth.tenant")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("landlord")}
                    className={cn(
                      "flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all",
                      role === "landlord"
                        ? "border-primary bg-primary/5"
                        : "border-muted hover:border-primary/50"
                    )}
                  >
                    <Building2
                      className={cn(
                        "h-5 w-5",
                        role === "landlord" ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <span
                      className={cn(
                        "text-xs font-medium",
                        role === "landlord" ? "text-primary" : "text-muted-foreground"
                      )}
                    >
                      {t("auth.landlord")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("agent")}
                    className={cn(
                      "flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all",
                      role === "agent"
                        ? "border-primary bg-primary/5"
                        : "border-muted hover:border-primary/50"
                    )}
                  >
                    <Briefcase
                      className={cn(
                        "h-5 w-5",
                        role === "agent" ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <span
                      className={cn(
                        "text-xs font-medium",
                        role === "agent" ? "text-primary" : "text-muted-foreground"
                      )}
                    >
                      {t("auth.agent")}
                    </span>
                  </button>
                </div>
                {/* Agent info notice */}
                {role === "agent" && (
                  <p className="text-xs text-muted-foreground mt-2 p-2 bg-orange-50 rounded-lg">
                    After registration, you'll need a landlord to activate your account before you can manage their properties.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="fullName">{t("auth.fullName")}</Label>
                <Input
                  id="fullName"
                  type="text"
                  placeholder={t("auth.fullNamePlaceholder")}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                />
              </div>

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
                <Label htmlFor="password">{t("auth.password")}</Label>
                <PasswordInput
                  id="password"
                  placeholder="Create a strong password"
                  value={password}
                  onChange={handlePasswordChange}
                  autoComplete="new-password"
                  showStrengthHint={!passwordError}
                  error={passwordError}
                />
              </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-4">
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? t("auth.creatingAccount") : t("auth.createAccount")}
              </Button>
              <p className="text-sm text-muted-foreground text-center">
                {t("auth.haveAccount")}{" "}
                <Link to="/login" className="text-primary hover:underline font-medium">
                  {t("auth.signIn")}
                </Link>
              </p>
            </CardFooter>
          </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
