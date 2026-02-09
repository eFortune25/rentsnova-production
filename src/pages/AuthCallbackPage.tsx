import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export function AuthCallbackPage() {
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        console.log("[AuthCallback] Processing auth callback...");
        console.log("[AuthCallback] Current URL:", window.location.href);
        console.log("[AuthCallback] Hash:", window.location.hash);
        console.log("[AuthCallback] Search:", window.location.search);

        // Check for error in URL (can be in hash or query params)
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const queryParams = new URLSearchParams(window.location.search);

        const errorDescription = hashParams.get("error_description") || queryParams.get("error_description");
        const errorCode = hashParams.get("error") || queryParams.get("error");

        if (errorDescription || errorCode) {
          console.error("[AuthCallback] ❌ Error in URL:", errorDescription || errorCode);
          setStatus("error");
          setErrorMessage(errorDescription || errorCode || "Authentication failed");
          return;
        }

        // For email confirmation, Supabase uses hash-based tokens (#access_token=...)
        // The Supabase client with detectSessionInUrl: true will automatically
        // detect and process the hash fragment when we call getSession()

        // Wait a moment for Supabase to process the hash fragment
        // This is important because detectSessionInUrl processes the hash asynchronously
        await new Promise(resolve => setTimeout(resolve, 500));

        // Now get the session - Supabase should have processed the hash
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          console.error("[AuthCallback] ❌ Session error:", sessionError);
          setStatus("error");
          setErrorMessage(sessionError.message || "Failed to verify email. Please try again.");
          return;
        }

        if (!session) {
          // No session yet - the hash might not have been processed
          // Try listening for auth state change
          console.log("[AuthCallback] No session found, waiting for auth state change...");

          const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, newSession) => {
            console.log("[AuthCallback] Auth state changed:", event);

            if (event === "SIGNED_IN" && newSession) {
              subscription.unsubscribe();
              await handleSuccessfulAuth(newSession);
            } else if (event === "TOKEN_REFRESHED" && newSession) {
              subscription.unsubscribe();
              await handleSuccessfulAuth(newSession);
            }
          });

          // Set a timeout in case the auth state change never fires
          setTimeout(() => {
            subscription.unsubscribe();
            if (status === "loading") {
              console.error("[AuthCallback] ❌ Timeout waiting for session");
              setStatus("error");
              setErrorMessage("Verification timed out. Please try clicking the link again or sign up again.");
            }
          }, 10000);

          return;
        }

        // Session found - process it
        await handleSuccessfulAuth(session);

      } catch (err) {
        console.error("[AuthCallback] Unexpected error:", err);
        setStatus("error");
        setErrorMessage("An error occurred during verification. Please try again.");
      }
    };

    const handleSuccessfulAuth = async (session: any) => {
      console.log("[AuthCallback] ✅ Session established!");
      console.log("[AuthCallback] User:", {
        id: session.user.id,
        email: session.user.email,
        emailConfirmed: !!session.user.email_confirmed_at,
        role: session.user.user_metadata?.role
      });

      // Clear the pending email confirmation flags
      sessionStorage.removeItem('pendingEmailConfirmation');
      sessionStorage.removeItem('pendingEmailAddress');
      console.log("[AuthCallback] Cleared pending confirmation flags");

      // Refresh user data in AuthContext
      await refreshUser();

      setStatus("success");

      // Determine redirect based on user role from metadata
      const role = session.user.user_metadata?.role || 'tenant';
      let redirectPath = "/onboarding/complete-profile";

      // Check if profile is already complete
      const { data: profile } = await supabase
        .from("profiles")
        .select("profile_completed")
        .eq("id", session.user.id)
        .single();

      if (profile?.profile_completed) {
        // Profile already complete - go to appropriate dashboard
        switch (role) {
          case 'landlord':
            redirectPath = "/dashboard";
            break;
          case 'agent':
            redirectPath = "/agent-dashboard";
            break;
          default:
            // tenant and any other role goes to dashboard
            redirectPath = "/dashboard";
            break;
        }
        console.log("[AuthCallback] Profile complete, redirecting to:", redirectPath);
      } else {
        console.log("[AuthCallback] Profile incomplete, redirecting to complete profile");
      }

      // Redirect after showing success message
      setTimeout(() => {
        navigate(redirectPath, { replace: true });
      }, 1500);
    };

    handleAuthCallback();
  }, [navigate, refreshUser, status]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 to-white p-4">
      <div className="w-full max-w-md text-center">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary">
            <span className="text-primary-foreground font-bold text-lg">R</span>
          </div>
          <span className="font-bold text-2xl">
            Rents<span className="text-primary">Nova</span>
          </span>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          {status === "loading" && (
            <>
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Verifying your email...</h2>
              <p className="text-muted-foreground">Please wait a moment.</p>
            </>
          )}

          {status === "success" && (
            <>
              <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Email Verified!</h2>
              <p className="text-muted-foreground">Redirecting you to your dashboard...</p>
            </>
          )}

          {status === "error" && (
            <>
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                <XCircle className="h-8 w-8 text-red-600" />
              </div>
              <h2 className="text-xl font-semibold mb-2">Verification Failed</h2>
              <p className="text-muted-foreground mb-4">{errorMessage}</p>
              <button
                onClick={() => navigate("/signup")}
                className="text-primary hover:underline font-medium"
              >
                Try signing up again
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
