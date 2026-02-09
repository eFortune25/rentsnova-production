import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { PropertyProvider } from "@/context/PropertyContext";
import { TenantProvider } from "@/context/TenantContext";
import { AgentProvider } from "@/context/AgentContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppLayout } from "@/components/layout/AppLayout";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { SignupPage } from "@/pages/SignupPage";
import { AgentSignupPage } from "@/pages/AgentSignupPage";
import { EmailConfirmationPage } from "@/pages/EmailConfirmationPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/ResetPasswordPage";
import { CompleteProfilePage } from "@/pages/CompleteProfilePage";
import { AuthCallbackPage } from "@/pages/AuthCallbackPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { AdminDashboardPage } from "@/pages/AdminDashboardPage";
import { PropertiesPage } from "@/pages/PropertiesPage";
import { PropertyDetailPage } from "@/pages/PropertyDetailPage";
import { UnitsPage } from "@/pages/UnitsPage";
import { TenantsPage } from "@/pages/TenantsPage";
import { MessagesPage } from "@/pages/MessagesPage";
import { ListingsPage } from "@/pages/ListingsPage";
import { MyHomePage } from "@/pages/MyHomePage";
import { AgentsPage } from "@/pages/AgentsPage";
import { ApplicationPage } from "@/pages/ApplicationPage";
import { LeasePage } from "@/pages/LeasePage";
import { CreateLeasePage } from "@/pages/CreateLeasePage";
import { CreateLeasePageNew } from "@/pages/CreateLeasePageNew";
import { SignLeasePage } from "@/pages/SignLeasePage";
import { LeasesManagePage } from "@/pages/LeasesManagePage";
import { LeaseDetailPage } from "@/pages/LeaseDetailPage";
import { PaymentsManagePage } from "@/pages/PaymentsManagePage";
import { PaymentsPage } from "@/pages/PaymentsPage";
import { AccountPage } from "@/pages/AccountPage";
import { ApplicationsManagePage } from "@/pages/ApplicationsManagePage";
import { AgentDashboardPage } from "@/pages/AgentDashboardPage";
import { InspectionsPage } from "@/pages/InspectionsPage";
import { NewInspectionPage } from "@/pages/NewInspectionPage";
import { InspectionDetailPage } from "@/pages/InspectionDetailPage";
import { Loader2, AlertTriangle } from "lucide-react";
import { useMockData } from "@/lib/supabase";

// Banner shown when Supabase is not configured
function MockModeBanner() {
  if (!useMockData) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-amber-500 text-amber-950 px-4 py-2 text-center text-sm font-medium shadow-md">
      <div className="flex items-center justify-center gap-2">
        <AlertTriangle className="h-4 w-4" />
        <span>
          <strong>MOCK MODE:</strong> Supabase not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables.
        </span>
      </div>
    </div>
  );
}

// Loading component
function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 to-white">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
        <p className="text-muted-foreground">Loading...</p>
      </div>
    </div>
  );
}

// Wrapper to redirect authenticated users from public pages
// CRITICAL: Do NOT show loading screen for public routes - this causes component unmount
// and loses local state (like "Check your email" confirmation screen)
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  // IMPORTANT: We only redirect if authenticated AND not loading
  // During loading, we continue showing the page to preserve local state
  if (!isLoading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  // Always render children - never show LoadingScreen for public routes
  // This preserves component state during auth operations
  return <>{children}</>;
}

// Protected route - requires valid session + confirmed email + completed profile
// Requirements: session EXISTS + email_confirmed_at is NOT null + profile IS complete
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, needsEmailConfirmation, needsProfileCompletion } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  // CRITICAL: Not authenticated (no session OR email not confirmed)
  if (!isAuthenticated) {
    console.log("[ProtectedRoute] ❌ Not authenticated - redirecting to login");
    return <Navigate to="/login" replace />;
  }

  // Email not confirmed - redirect to signup to show "Check your email" message
  // We no longer sign out users with unconfirmed emails, we just block access
  if (needsEmailConfirmation) {
    console.log("[ProtectedRoute] ❌ Email not confirmed - redirecting to signup");
    return <Navigate to="/signup" replace />;
  }

  // User is authenticated, email confirmed, but profile not complete
  if (needsProfileCompletion) {
    console.log("[ProtectedRoute] Profile not complete - redirecting to complete profile");
    return <Navigate to="/onboarding/complete-profile" replace />;
  }

  console.log("[ProtectedRoute] ✅ Access granted - fully authenticated with completed profile");
  return <>{children}</>;
}

// Email confirmation is now handled inline in SignupPage
// This route is kept for backwards compatibility but redirects appropriately

// Route for profile completion - only accessible with valid session + confirmed email
// Requirements: session EXISTS + email_confirmed_at is NOT null + profile NOT complete
function ProfileCompletionRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, needsEmailConfirmation, needsProfileCompletion, session } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  // CRITICAL: Not authenticated (no session OR email not confirmed)
  if (!isAuthenticated) {
    console.log("[ProfileCompletionRoute] ❌ Not authenticated - redirecting to login");
    return <Navigate to="/login" replace />;
  }

  // Email not confirmed - redirect to signup to show "Check your email" message
  // We no longer sign out users with unconfirmed emails, we just block access
  if (needsEmailConfirmation) {
    console.log("[ProfileCompletionRoute] ❌ Email not confirmed - redirecting to signup");
    return <Navigate to="/signup" replace />;
  }

  // Profile already complete - redirect to dashboard
  if (!needsProfileCompletion) {
    console.log("[ProfileCompletionRoute] Profile already complete - redirecting to dashboard");
    return <Navigate to="/dashboard" replace />;
  }

  console.log("[ProfileCompletionRoute] ✅ Access granted - session valid, email confirmed, profile incomplete");
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicRoute>
            <SignupPage />
          </PublicRoute>
        }
      />
      <Route
        path="/agent-signup"
        element={
          <PublicRoute>
            <AgentSignupPage />
          </PublicRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicRoute>
            <ForgotPasswordPage />
          </PublicRoute>
        }
      />
      <Route
        path="/reset-password"
        element={<ResetPasswordPage />}
      />

      {/* Auth flow routes */}
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      {/* Email confirmation is now shown inline in SignupPage - redirect to signup for backwards compatibility */}
      <Route path="/auth/confirm-email" element={<Navigate to="/signup" replace />} />
      <Route
        path="/onboarding/complete-profile"
        element={
          <ProfileCompletionRoute>
            <CompleteProfilePage />
          </ProfileCompletionRoute>
        }
      />

      {/* Protected routes */}
      <Route element={
        <ProtectedRoute>
          <AppLayout />
        </ProtectedRoute>
      }>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/properties" element={<PropertiesPage />} />
        <Route path="/properties/:propertyId" element={<PropertyDetailPage />} />
        <Route path="/units" element={<UnitsPage />} />
        <Route path="/tenants" element={<TenantsPage />} />
        <Route path="/applications-manage" element={<ApplicationsManagePage />} />
        <Route path="/agents" element={<AgentsPage />} />
        <Route path="/agent-dashboard" element={<AgentDashboardPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/listings" element={<ListingsPage />} />
        <Route path="/my-home" element={<MyHomePage />} />
        <Route path="/application" element={<ApplicationPage />} />
        <Route path="/lease" element={<LeasePage />} />
        <Route path="/leases" element={<LeasesManagePage />} />
        <Route path="/leases/:leaseId" element={<LeaseDetailPage />} />
        <Route path="/payments-manage" element={<PaymentsManagePage />} />
        <Route path="/lease/create" element={<CreateLeasePageNew />} />
        <Route path="/lease/create/advanced" element={<CreateLeasePage />} />
        <Route path="/lease/sign/:leaseId" element={<SignLeasePage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/account" element={<AccountPage />} />
        {/* Inspections - landlord, agent, tenant */}
        <Route path="/inspections" element={<InspectionsPage />} />
        <Route path="/inspections/new" element={<NewInspectionPage />} />
        <Route path="/inspections/:id" element={<InspectionDetailPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <PropertyProvider>
            <TenantProvider>
              <AgentProvider>
                <BrowserRouter>
                  {/* Show warning banner when Supabase is not configured */}
                  <MockModeBanner />
                  {/* Add top padding when mock banner is shown */}
                  <div className={useMockData ? "pt-10" : ""}>
                    <AppRoutes />
                  </div>
                </BrowserRouter>
              </AgentProvider>
            </TenantProvider>
          </PropertyProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}

// Log app initialization
console.log("[RentsNova] App initialized");

export default App;
