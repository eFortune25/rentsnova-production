import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/**
 * AgentSignupPage - Redirects to regular signup
 *
 * Agents can now self-register through the regular signup page.
 * This page exists for backwards compatibility with old links.
 */
export function AgentSignupPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect to signup page with agent role pre-selected hint
    navigate("/signup?role=agent", { replace: true });
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-muted-foreground">Redirecting to signup...</p>
    </div>
  );
}
