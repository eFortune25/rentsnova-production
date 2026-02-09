import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export function usePendingLeases() {
  const [hasPendingLease, setHasPendingLease] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    if (!user || user.role !== "tenant") {
      setHasPendingLease(false);
      setIsLoading(false);
      return;
    }

    checkPendingLeases();

    // Subscribe to lease changes
    const subscription = supabase
      .channel("pending-leases")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "leases",
          filter: `tenant_id=eq.${user.id}`,
        },
        () => {
          checkPendingLeases();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [user]);

  async function checkPendingLeases() {
    try {
      if (!user) return;

      const { data, error } = await supabase
        .from("leases")
        .select("id")
        .eq("tenant_id", user.id)
        .eq("status", "pending_tenant_signature")
        .limit(1);

      if (error) throw error;

      setHasPendingLease((data?.length || 0) > 0);
    } catch (error) {
      console.error("Error checking pending leases:", error);
      setHasPendingLease(false);
    } finally {
      setIsLoading(false);
    }
  }

  return { hasPendingLease, isLoading };
}
