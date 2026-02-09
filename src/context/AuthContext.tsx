import type React from "react";
import { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { supabase, useMockData } from "@/lib/supabase";
import { authService, type SignupRole } from "@/services";
import type { UserRole, Profile } from "@/lib/database.types";

// Re-export UserRole for backwards compatibility
export type { UserRole };

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  profile: Profile | null;
  emailConfirmed: boolean;
  profileCompleted: boolean;
}

interface AuthContextType {
  user: User | null;
  session: any | null; // Supabase session
  isAuthenticated: boolean;
  isLoading: boolean;
  isEmailConfirmed: boolean;
  isProfileCompleted: boolean;
  needsEmailConfirmation: boolean;
  needsProfileCompletion: boolean;
  login: (email: string, password: string) => Promise<{ error: string | null }>;
  signup: (email: string, password: string, fullName: string, role: SignupRole) => Promise<{ error: string | null; needsConfirmation?: boolean; hasSession?: boolean }>;
  logout: () => Promise<void>;
  acceptAgentInvitation: (invitationId: string, email: string, password: string, fullName: string) => Promise<{ error: string | null }>;
  completeProfile: (data: { phone?: string }) => Promise<{ error: string | null }>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper to fetch profile with timeout and retry, and do not overwrite valid user data with fallback
async function fetchUserProfile(userId: string, email: string, emailConfirmedAt: string | null, retryCount = 0): Promise<User | null> {
  console.log("[AuthContext] Fetching profile for user:", userId);

  // Create a timeout promise (10 seconds)
  const timeoutPromise = new Promise<null>((resolve) => {
    setTimeout(() => {
      console.warn("[AuthContext] Profile fetch timed out");
      resolve(null);
    }, 10000); // 10 second timeout
  });

  // Create the fetch promise
  const fetchPromise = (async (): Promise<User | null> => {
    try {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      if (error) {
        console.warn("[AuthContext] Profile fetch error:", error.message);

        // Retry once if there's an error
        if (retryCount < 1) {
          console.log("[AuthContext] Retrying profile fetch...");
          await new Promise(resolve => setTimeout(resolve, 1000));
          return fetchUserProfile(userId, email, emailConfirmedAt, retryCount + 1);
        }

        return null; // Return null instead of default tenant - let caller decide
      }

      if (!profile) {
        console.warn("[AuthContext] No profile found for user:", userId);
        return null;
      }

      const emailConfirmed = !!emailConfirmedAt;
      const profileCompleted = profile.profile_completed ?? false;

      console.log("[AuthContext] Profile fetched successfully:", profile.role, "emailConfirmed:", emailConfirmed, "profileCompleted:", profileCompleted);
      return {
        id: userId,
        email: email,
        fullName: profile.full_name || "User",
        role: (profile.role as UserRole) || "tenant",
        profile: profile,
        emailConfirmed,
        profileCompleted,
      };
    } catch (error) {
      console.error("[AuthContext] Error fetching profile:", error);
      return null;
    }
  })();

  // Race between fetch and timeout
  const result = await Promise.race([fetchPromise, timeoutPromise]);

  // If timeout won, return null (do not overwrite valid user data)
  if (result === null) {
    return null;
  }

  return result;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Track if we've successfully fetched the profile to avoid overwriting with null
  const profileFetchedRef = useRef(false);
  const currentUserIdRef = useRef<string | null>(null);
  const currentUserRoleRef = useRef<UserRole | null>(null);

  // CRITICAL: Authentication is based on SESSION + EMAIL CONFIRMATION, not just user presence
  // Supabase creates a user record on signup, but only creates a session AFTER email confirmation
  const isEmailConfirmed = !!session?.user?.email_confirmed_at;
  const isProfileCompleted = user?.profileCompleted ?? false;

  // Check if there's a pending email confirmation from signup
  const pendingEmailConfirmation = typeof window !== 'undefined'
    ? sessionStorage.getItem('pendingEmailConfirmation') === 'true'
    : false;

  // User is AUTHENTICATED only if:
  // 1. Valid session exists
  // 2. Email is confirmed (session.user.email_confirmed_at is not null)
  // 3. No pending email confirmation from recent signup
  const isAuthenticated = !!session && isEmailConfirmed && !pendingEmailConfirmation;

  // User needs email confirmation if:
  // 1. They have a pending confirmation from signup, OR
  // 2. They have a session but email is not confirmed
  const needsEmailConfirmation = pendingEmailConfirmation || (!!session && !isEmailConfirmed);

  // User needs profile completion if authenticated and email confirmed but profile not complete
  const needsProfileCompletion = isAuthenticated && !isProfileCompleted;

  // Initialize from session and listen for auth changes
  useEffect(() => {
    // If using mock data, use the mock auth service
    if (useMockData) {
      const initMockAuth = async () => {
        try {
          const authUser = await authService.getCurrentUser();
          if (authUser?.profile) {
            setUser({
              id: authUser.id,
              email: authUser.email,
              fullName: authUser.profile.full_name || "User",
              role: authUser.profile.role || "tenant",
              profile: authUser.profile,
              emailConfirmed: true,
              profileCompleted: authUser.profile.profile_completed ?? true,
            });
            profileFetchedRef.current = true;
            currentUserIdRef.current = authUser.id;
            currentUserRoleRef.current = authUser.profile.role || "tenant";
          }
        } catch (error) {
          console.error("[AuthContext] Mock auth error:", error);
        } finally {
          setIsLoading(false);
        }
      };
      initMockAuth();
      return;
    }

    // Real Supabase auth
    let mounted = true;

    const initSession = async () => {
      try {
        console.log("[AuthContext] Getting session...");
        const { data: { session: currentSession }, error } = await supabase.auth.getSession();

        if (error) {
          console.error("[AuthContext] Session error:", error);
          if (mounted) setIsLoading(false);
          return;
        }

        if (currentSession?.user) {
          console.log("[AuthContext] Session found for user:", currentSession.user.id);

          // CRITICAL: Check if email is confirmed
          const emailConfirmedAt = currentSession.user.email_confirmed_at;
          const emailConfirmed = !!emailConfirmedAt;

          // ALWAYS keep the session - route guards will block access if email not confirmed
          if (mounted) setSession(currentSession);
          currentUserIdRef.current = currentSession.user.id;

          if (!emailConfirmed) {
            // Session exists but email NOT confirmed
            // DO NOT sign out - just don't fetch profile, route guards will handle access
            console.warn("[AuthContext] Session exists but email NOT confirmed. Keeping session, blocking app access via route guards.");
            if (mounted) {
              setUser(null);
              setIsLoading(false);
            }
            return;
          }

          // Email is confirmed - fetch profile
          const userProfile = await fetchUserProfile(
            currentSession.user.id,
            currentSession.user.email || "",
            emailConfirmedAt
          );

          if (mounted && userProfile) {
            setUser(userProfile);
            profileFetchedRef.current = true;
            currentUserRoleRef.current = userProfile.role;
          }
        } else {
          console.log("[AuthContext] No active session");
          if (mounted) {
            setSession(null);
            setUser(null);
          }
        }
      } catch (error) {
        console.error("[AuthContext] Init session error:", error);
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    // Listen for auth state changes
    let subscription: { unsubscribe: () => void } | null = null;

    try {
      const { data } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
        console.log("[AuthContext] Auth state changed:", event);

        try {
          if (event === "SIGNED_IN" && currentSession?.user) {
            // CRITICAL: Check if email is confirmed
            const emailConfirmed = !!currentSession.user.email_confirmed_at;

            // ALWAYS keep the session - route guards will block access if email not confirmed
            if (mounted) setSession(currentSession);
            currentUserIdRef.current = currentSession.user.id;

            if (!emailConfirmed) {
              // Session created but email NOT confirmed
              // DO NOT sign out - just don't fetch profile, route guards will handle access
              console.warn("[AuthContext] SIGNED_IN but email NOT confirmed. Keeping session, blocking app access via route guards.");
              if (mounted) {
                setUser(null);
              }
              return;
            }

            // Email is confirmed - fetch profile
            // Only fetch profile if this is a new user or we haven't fetched yet
            const isSameUser = currentUserIdRef.current === currentSession.user.id;

            if (isSameUser && profileFetchedRef.current) {
              console.log("[AuthContext] Skipping duplicate profile fetch for same user");
              return;
            }

            const emailConfirmedAt = currentSession.user.email_confirmed_at || null;
            const userProfile = await fetchUserProfile(
              currentSession.user.id,
              currentSession.user.email || "",
              emailConfirmedAt
            );

            if (mounted && userProfile) {
              setUser(userProfile);
              profileFetchedRef.current = true;
              currentUserRoleRef.current = userProfile.role;
            }
          } else if (event === "SIGNED_OUT") {
            if (mounted) {
              setSession(null);
              setUser(null);
              profileFetchedRef.current = false;
              currentUserIdRef.current = null;
              currentUserRoleRef.current = null;
            }
          } else if (event === "TOKEN_REFRESHED" && currentSession?.user) {
            console.log("[AuthContext] Token refreshed");

            // ALWAYS keep the session - route guards will block access if email not confirmed
            if (mounted) setSession(currentSession);

            // Check if email is confirmed
            const emailConfirmed = !!currentSession.user.email_confirmed_at;
            if (!emailConfirmed) {
              // DO NOT sign out - just don't set user, route guards will handle access
              console.warn("[AuthContext] Token refreshed but email NOT confirmed. Keeping session, blocking app access via route guards.");
              if (mounted) {
                setUser(null);
              }
            }
          } else if (event === "INITIAL_SESSION" && currentSession?.user) {
            // Skip if we already have the user loaded
            if (profileFetchedRef.current && currentUserIdRef.current === currentSession.user.id) {
              console.log("[AuthContext] Skipping INITIAL_SESSION - already loaded");
              return;
            }
          }
        } catch (err) {
          console.error("[AuthContext] Error handling auth state change:", err);
        }
      });
      subscription = data.subscription;
    } catch (err) {
      console.error("[AuthContext] Failed to set up auth listener:", err);
    }

    initSession();

    return () => {
      mounted = false;
      if (subscription) {
        subscription.unsubscribe();
      }
    };
  }, []);

  const refreshUser = useCallback(async () => {
    const { data: { session: currentSession } } = await supabase.auth.getSession();
    if (currentSession?.user) {
      // ALWAYS keep the session
      setSession(currentSession);

      const emailConfirmed = !!currentSession.user.email_confirmed_at;

      if (!emailConfirmed) {
        // Session exists but email not confirmed
        // DO NOT sign out - just don't set user, route guards will handle access
        console.warn("[refreshUser] Email not confirmed. Keeping session, blocking app access via route guards.");
        setUser(null);
        return;
      }

      const emailConfirmedAt = currentSession.user.email_confirmed_at || null;
      const userProfile = await fetchUserProfile(
        currentSession.user.id,
        currentSession.user.email || "",
        emailConfirmedAt
      );
      if (userProfile) {
        setUser(userProfile);
      }
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<{ error: string | null }> => {
    setIsLoading(true);
    try {
      if (useMockData) {
        const { user: authUser, error } = await authService.login({ email, password });
        if (error || !authUser?.profile) {
          setIsLoading(false);
          return { error: error || "Login failed" };
        }
        setUser({
          id: authUser.id,
          email: authUser.email,
          fullName: authUser.profile.full_name,
          role: authUser.profile.role,
          profile: authUser.profile,
          emailConfirmed: true,
          profileCompleted: authUser.profile.profile_completed ?? true,
        });
        profileFetchedRef.current = true;
        currentUserIdRef.current = authUser.id;
        currentUserRoleRef.current = authUser.profile.role;
        setIsLoading(false);
        return { error: null };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setIsLoading(false);
        return { error: error.message };
      }

      if (!data.user || !data.session) {
        setIsLoading(false);
        return { error: "Login failed" };
      }

      // CRITICAL: Check if email is confirmed
      const emailConfirmed = !!data.user.email_confirmed_at;
      if (!emailConfirmed) {
        setIsLoading(false);
        return { error: "Please verify your email before signing in. Check your inbox for the confirmation link." };
      }

      // Email is confirmed - set session and fetch profile
      setSession(data.session);

      const emailConfirmedAt = data.user.email_confirmed_at || null;
      const userProfile = await fetchUserProfile(data.user.id, data.user.email || email, emailConfirmedAt);

      if (userProfile) {
        setUser(userProfile);
        profileFetchedRef.current = true;
        currentUserIdRef.current = data.user.id;
        currentUserRoleRef.current = userProfile.role;
      }

      setIsLoading(false);
      return { error: null };
    } catch (err) {
      setIsLoading(false);
      return { error: "Login failed. Please try again." };
    }
  }, []);

  const signup = useCallback(async (
    email: string,
    password: string,
    fullName: string,
    role: SignupRole
  ): Promise<{ error: string | null; needsConfirmation?: boolean; hasSession?: boolean }> => {
    // Validate role - tenant, landlord, or agent
    const validRoles: SignupRole[] = ["tenant", "landlord", "agent"];
    if (!validRoles.includes(role)) {
      return { error: "Invalid role. Please select tenant, landlord, or agent." };
    }

    // IMPORTANT: Do NOT set isLoading(true) here!
    // The SignupPage uses its own local isSubmitting state.
    // Setting isLoading(true) causes PublicRoute to unmount SignupPage,
    // which loses the local state needed for showing "Check your email" message.
    try {
      if (useMockData) {
        const { user: authUser, error } = await authService.signup({
          email,
          password,
          fullName,
          role,
        });
        if (error || !authUser?.profile) {
          return { error: error || "Signup failed" };
        }
        setUser({
          id: authUser.id,
          email: authUser.email,
          fullName: authUser.profile.full_name,
          role: authUser.profile.role,
          profile: authUser.profile,
          emailConfirmed: true,
          profileCompleted: authUser.profile.profile_completed ?? false,
        });
        profileFetchedRef.current = true;
        currentUserIdRef.current = authUser.id;
        currentUserRoleRef.current = authUser.profile.role;
        return { error: null, needsConfirmation: false, hasSession: true };
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: role,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        return { error: error.message };
      }

      if (!data.user) {
        return { error: "Signup failed" };
      }

      // CRITICAL: Check if a session was created
      // With email confirmation ENABLED: data.session will be NULL
      // With email confirmation DISABLED: data.session will exist immediately
      const hasSession = !!data.session;

      console.log("[AuthContext] Signup result:", {
        userId: data.user.id,
        email: data.user.email,
        hasSession,
        emailConfirmedAt: data.user.email_confirmed_at,
        needsConfirmation: !hasSession
      });

      if (!hasSession) {
        // Session is NULL - email confirmation is ENABLED and required
        // User must click the confirmation link before they can access the app
        console.log("[AuthContext] ✅ Email confirmation ENABLED - User must verify email before session is created");

        // Store email for the confirmation screen
        sessionStorage.setItem('pendingEmailConfirmation', 'true');
        sessionStorage.setItem('pendingEmailAddress', data.user.email || email);

        // DO NOT set user or session - user is NOT authenticated yet
        return {
          error: null,
          needsConfirmation: true,
          hasSession: false
        };
      }

      // Session exists immediately - email confirmation is DISABLED
      console.warn("[AuthContext] ⚠️ Email confirmation is DISABLED in Supabase!");
      console.warn("[AuthContext] Session created immediately without email verification");
      console.warn("[AuthContext] Enable it: Supabase Dashboard > Authentication > Providers > Email > Confirm email");

      // Session exists - set it (email confirmation disabled)
      setSession(data.session);
      return {
        error: null,
        needsConfirmation: false,
        hasSession: true
      };
    } catch (err) {
      return { error: "Signup failed. Please try again." };
    }
  }, []);

  const completeProfile = useCallback(async (data: { phone?: string }): Promise<{ error: string | null }> => {
    if (!user) {
      return { error: "Not authenticated" };
    }

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          phone: data.phone,
          profile_completed: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (error) {
        console.error("[AuthContext] Error completing profile:", error);
        return { error: error.message };
      }

      // Update local user state
      setUser(prev => prev ? {
        ...prev,
        profileCompleted: true,
        profile: prev.profile ? { ...prev.profile, phone: data.phone, profile_completed: true } : null,
      } : null);

      return { error: null };
    } catch (err) {
      return { error: "Failed to complete profile. Please try again." };
    }
  }, [user]);

  const acceptAgentInvitation = useCallback(async (
    invitationId: string,
    email: string,
    password: string,
    fullName: string
  ): Promise<{ error: string | null }> => {
    setIsLoading(true);
    try {
      const { user: authUser, error } = await authService.createAgentProfile(
        invitationId,
        { email, password, fullName }
      );

      if (error || !authUser?.profile) {
        setIsLoading(false);
        return { error: error || "Failed to accept invitation" };
      }

      setUser({
        id: authUser.id,
        email: authUser.email,
        fullName: authUser.profile.full_name,
        role: authUser.profile.role,
        profile: authUser.profile,
        emailConfirmed: true,
        profileCompleted: authUser.profile.profile_completed ?? true,
      });
      profileFetchedRef.current = true;
      currentUserIdRef.current = authUser.id;
      currentUserRoleRef.current = authUser.profile.role;
      setIsLoading(false);
      return { error: null };
    } catch (err) {
      setIsLoading(false);
      return { error: "Failed to accept invitation. Please try again." };
    }
  }, []);

  const logout = useCallback(async () => {
    if (useMockData) {
      await authService.logout();
    } else {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    profileFetchedRef.current = false;
    currentUserIdRef.current = null;
    currentUserRoleRef.current = null;
    // Clear any pending email confirmation data
    sessionStorage.removeItem('pendingEmailConfirmation');
    sessionStorage.removeItem('pendingEmailAddress');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isAuthenticated,
        isLoading,
        isEmailConfirmed,
        isProfileCompleted,
        needsEmailConfirmation,
        needsProfileCompletion,
        login,
        signup,
        logout,
        acceptAgentInvitation,
        completeProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
