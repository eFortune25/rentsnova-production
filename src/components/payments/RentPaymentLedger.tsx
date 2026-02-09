import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Home, User, Banknote, Building2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { formatCurrency as formatCurrencyUtil } from "@/lib/currency";
import {
  calculateDaysLate as calcDaysLate,
  calculateLateFee as calcLateFee,
  determineLedgerStatus,
  getStatusColorClasses,
  type LedgerStatus,
} from "@/lib/payment-calculations";

// ==================== TYPES ====================

interface RentLedgerRow {
  payment_id: string;
  period: string; // "2026-01"
  due_date: string; // "2026-01-05"
  rent_amount: number;
  currency: string;
  paid_date: string | null;
  amount_paid: number | null;
  days_late: number;
  late_fee: number;
  status: LedgerStatus;
}

// LedgerStatus type imported from payment-calculations

interface RentPaymentLedgerProps {
  leaseId: string;
  showLeaseSelector?: boolean; // Optional: show dropdown to switch leases (for landlords)
}

// ==================== HELPER FUNCTIONS ====================

function formatPeriod(period: string): string {
  // "2026-01" → "Jan 2026"
  const [year, month] = period.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function formatDate(dateString: string | null): string {
  // "2026-01-05" → "05 Jan 2026"
  if (!dateString) return "—";
  const date = new Date(dateString);
  const day = date.getDate().toString().padStart(2, "0");
  const month = date.toLocaleDateString("en-US", { month: "short" });
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

function formatCurrency(amount: number | null, currency: string): string {
  if (amount === null) return "—";
  // Format with thousands separator: 75000 → "75,000"
  const formatted = new Intl.NumberFormat("en-US").format(amount);
  return `${formatted} ${currency}`;
}

// Helper functions moved to @/lib/payment-calculations.ts

// Status Badge Component
function StatusBadge({ status }: { status: LedgerStatus }) {
  const colors = getStatusColorClasses(status);
  return (
    <Badge
      variant="outline"
      className={`${colors.background} ${colors.text} ${colors.border}`}
    >
      {status}
    </Badge>
  );
}

// ==================== COMPONENT ====================

// Lease info for header display
interface LeaseInfo {
  tenant_name: string;
  unit_label: string;
  property_name: string;
  monthly_rent: number;
}

// Lease option for selector
interface LeaseOption {
  id: string;
  tenant_name: string;
  unit_label: string;
  property_name: string;
}

export function RentPaymentLedger({ leaseId: initialLeaseId, showLeaseSelector = false }: RentPaymentLedgerProps) {
  const [loading, setLoading] = useState(true);
  const [ledgerRows, setLedgerRows] = useState<RentLedgerRow[]>([]);
  const [currency, setCurrency] = useState("XAF");
  const [dailyLateFee, setDailyLateFee] = useState(0);
  const [leaseInfo, setLeaseInfo] = useState<LeaseInfo | null>(null);

  // Lease selector state
  const [selectedLeaseId, setSelectedLeaseId] = useState(initialLeaseId);
  const [availableLeases, setAvailableLeases] = useState<LeaseOption[]>([]);
  const [loadingLeases, setLoadingLeases] = useState(false);

  // Load available leases if selector is enabled
  useEffect(() => {
    if (showLeaseSelector) {
      loadAvailableLeases();
    }
  }, [showLeaseSelector]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: load when selectedLeaseId changes
  useEffect(() => {
    loadLedger();
  }, [selectedLeaseId]);

  async function loadAvailableLeases() {
    try {
      setLoadingLeases(true);

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get all leases where user is the landlord
      const { data: leases, error } = await supabase
        .from("leases")
        .select(`
          id,
          tenant:profiles!leases_tenant_id_fkey(full_name),
          unit:units!leases_unit_id_fkey(
            label,
            property:properties(name, landlord_id)
          )
        `)
        .eq("status", "active")
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Filter leases where user is the landlord
      const landlordLeases = leases?.filter((lease) => {
        const unit = Array.isArray(lease.unit) ? lease.unit[0] : lease.unit;
        const property = unit?.property ? (Array.isArray(unit.property) ? unit.property[0] : unit.property) : null;
        return property?.landlord_id === user.id;
      }) || [];

      // Transform to LeaseOption format
      const leaseOptions: LeaseOption[] = landlordLeases.map((lease) => {
        const tenant = Array.isArray(lease.tenant) ? lease.tenant[0] : lease.tenant;
        const unit = Array.isArray(lease.unit) ? lease.unit[0] : lease.unit;
        const property = unit?.property ? (Array.isArray(unit.property) ? unit.property[0] : unit.property) : null;

        return {
          id: lease.id,
          tenant_name: tenant?.full_name || "Unknown Tenant",
          unit_label: unit?.label || "Unknown Unit",
          property_name: property?.name || "Unknown Property",
        };
      });

      setAvailableLeases(leaseOptions);
      console.log("✅ Loaded available leases:", leaseOptions.length, leaseOptions);
    } catch (error) {
      console.error("❌ Error loading available leases:", error);
    } finally {
      setLoadingLeases(false);
    }
  }

  async function loadLedger() {
    try {
      setLoading(true);

      // Get lease details with tenant and unit info
      const { data: lease, error: leaseError } = await supabase
        .from("leases")
        .select(`
          currency,
          daily_late_fee_amount,
          monthly_rent,
          tenant:profiles!leases_tenant_id_fkey(full_name),
          unit:units!leases_unit_id_fkey(
            label,
            property:properties(name)
          )
        `)
        .eq("id", selectedLeaseId)
        .single();

      if (leaseError) throw leaseError;

      // Set currency and calculate daily late fee if not set
      const leaseCurrency = lease.currency || "XAF";
      const dailyFee = lease.daily_late_fee_amount || (lease.monthly_rent * 0.001); // Default 0.1% per day
      setCurrency(leaseCurrency);
      setDailyLateFee(dailyFee);

      // Set lease info for header
      // Handle Supabase foreign key joins which may return arrays or objects
      const tenant = Array.isArray(lease.tenant) ? lease.tenant[0] : lease.tenant;
      const unit = Array.isArray(lease.unit) ? lease.unit[0] : lease.unit;
      const property = unit?.property ? (Array.isArray(unit.property) ? unit.property[0] : unit.property) : null;

      const newLeaseInfo = {
        tenant_name: tenant?.full_name || "Unknown Tenant",
        unit_label: unit?.label || "Unknown Unit",
        property_name: property?.name || "Unknown Property",
        monthly_rent: lease.monthly_rent || 0,
      };
      console.log("📋 Lease Info loaded:", newLeaseInfo);
      setLeaseInfo(newLeaseInfo);

      // Get all payments for this lease with status and proofs
      const { data: payments, error: paymentsError } = await supabase
        .from("payments")
        .select(`
          id,
          month,
          due_date,
          amount,
          status,
          paid_at,
          paid_amount,
          days_late,
          payment_proofs (
            paid_date,
            amount_paid
          )
        `)
        .eq("lease_id", selectedLeaseId)
        .eq("payment_type", "rent")
        .order("due_date", { ascending: true }); // January (top) to December (bottom)

      if (paymentsError) throw paymentsError;

      // Transform to ledger rows
      const rows: RentLedgerRow[] = (payments || []).map((payment) => {
        const proof = payment.payment_proofs?.[0]; // Get first proof (most recent)
        const paymentStatus = (payment.status || "").toLowerCase();

        // Determine ledger status from payment status
        let status: LedgerStatus = "Upcoming";
        if (paymentStatus === "paid" || paymentStatus === "approved") {
          status = "Paid on Time";
          // Check if paid late
          const paidDate = proof?.paid_date || payment.paid_at;
          if (paidDate) {
            const paid = new Date(paidDate);
            const due = new Date(payment.due_date);
            if (paid > due) {
              status = "Paid Late";
            }
          }
        } else if (paymentStatus === "proof_uploaded" || paymentStatus === "pending") {
          status = "Under Review";
        } else if (paymentStatus === "rejected") {
          status = "Rejected";
        } else if (paymentStatus === "overdue" || paymentStatus === "late") {
          status = "Overdue";
        } else if (paymentStatus === "upcoming" || paymentStatus === "due") {
          status = "Upcoming";
        }

        // Calculate days late
        const paidDate = proof?.paid_date || payment.paid_at;
        const days_late = paidDate ? calcDaysLate(paidDate, payment.due_date) : 0;
        const late_fee = calcLateFee(days_late, dailyFee);

        return {
          payment_id: payment.id,
          period: payment.month || payment.due_date.slice(0, 7),
          due_date: payment.due_date,
          rent_amount: payment.amount,
          currency: leaseCurrency,
          paid_date: proof?.paid_date || payment.paid_at || null,
          amount_paid: proof?.amount_paid || payment.paid_amount || null,
          days_late,
          late_fee,
          status,
        };
      });

      setLedgerRows(rows);
      console.log(`✅ Loaded ${rows.length} payment rows for lease ${selectedLeaseId}`);
    } catch (error) {
      console.error("Error loading rent ledger:", error);
      console.error("Lease ID:", selectedLeaseId);
      // Don't throw - show empty state instead
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="text-xl">Rent Payment Ledger</CardTitle>
            <CardDescription>
              Complete payment history for this lease
            </CardDescription>
          </div>
        </div>

        {/* Lease Selector - Only visible for landlords */}
        {showLeaseSelector && (
          <div className="mt-4 space-y-2">
            <Label htmlFor="lease-selector" className="text-sm font-medium">
              Select Lease / Unit {availableLeases.length > 1 && `(${availableLeases.length} leases)`}
            </Label>
            {loadingLeases ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading available leases...
              </div>
            ) : availableLeases.length === 0 ? (
              <div className="text-sm text-muted-foreground py-2">
                No other leases found
              </div>
            ) : (
              <Select
                value={selectedLeaseId}
                onValueChange={setSelectedLeaseId}
                disabled={loadingLeases}
              >
                <SelectTrigger id="lease-selector" className="w-full md:w-96">
                  <SelectValue placeholder="Select a lease to view..." />
                </SelectTrigger>
                <SelectContent>
                  {availableLeases.map((lease) => (
                    <SelectItem key={lease.id} value={lease.id}>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{lease.tenant_name}</span>
                        <span className="text-muted-foreground">•</span>
                        <span className="text-sm text-muted-foreground">
                          {lease.property_name} - {lease.unit_label}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )}

        {/* Lease Info Header - Always visible */}
        <div className="mt-4 p-4 bg-orange-50 dark:bg-orange-950/30 rounded-lg border-2 border-orange-200 dark:border-orange-800">
          <p className="text-xs font-semibold text-orange-600 dark:text-orange-400 uppercase tracking-wide mb-3">Lease Details</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Property & Unit */}
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg">
                <Home className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Property & Unit</p>
                <p className="font-semibold text-sm">{leaseInfo?.property_name || "Loading..."}</p>
                <p className="text-sm text-muted-foreground">{leaseInfo?.unit_label || "—"}</p>
              </div>
            </div>

            {/* Tenant */}
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <User className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Tenant</p>
                <p className="font-semibold text-sm">{leaseInfo?.tenant_name || "Loading..."}</p>
              </div>
            </div>

            {/* Monthly Rent */}
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <Banknote className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Monthly Rent</p>
                <p className="font-semibold text-sm">{leaseInfo ? formatCurrencyUtil(leaseInfo.monthly_rent, currency) : "Loading..."}</p>
              </div>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4 font-medium">Period</th>
                <th className="text-left py-3 px-4 font-medium">Due Date</th>
                <th className="text-left py-3 px-4 font-medium">Rent Amount</th>
                <th className="text-left py-3 px-4 font-medium">Paid Date</th>
                <th className="text-left py-3 px-4 font-medium">Amount Paid</th>
                <th className="text-left py-3 px-4 font-medium">Days Late</th>
                <th className="text-left py-3 px-4 font-medium">Late Fee</th>
                <th className="text-left py-3 px-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {ledgerRows.map((row) => (
                <tr key={row.payment_id} className="border-b hover:bg-muted/50">
                  <td className="py-4 px-4">{formatPeriod(row.period)}</td>
                  <td className="py-4 px-4">{formatDate(row.due_date)}</td>
                  <td className="py-4 px-4">{formatCurrency(row.rent_amount, row.currency)}</td>
                  <td className="py-4 px-4">{formatDate(row.paid_date)}</td>
                  <td className="py-4 px-4">{formatCurrency(row.amount_paid, row.currency)}</td>
                  <td className="py-4 px-4">{row.days_late > 0 ? row.days_late : "—"}</td>
                  <td className="py-4 px-4">{row.late_fee > 0 ? formatCurrency(row.late_fee, row.currency) : "—"}</td>
                  <td className="py-4 px-4"><StatusBadge status={row.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-4">
          {ledgerRows.map((row) => (
            <Card key={row.payment_id}>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <div className="flex justify-between items-center font-semibold">
                    <span>{formatPeriod(row.period)}</span>
                    <StatusBadge status={row.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Due Date:</span>
                      <div>{formatDate(row.due_date)}</div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Rent Amount:</span>
                      <div>{formatCurrency(row.rent_amount, row.currency)}</div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Paid Date:</span>
                      <div>{formatDate(row.paid_date)}</div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Amount Paid:</span>
                      <div>{formatCurrency(row.amount_paid, row.currency)}</div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Days Late:</span>
                      <div>{row.days_late > 0 ? row.days_late : "—"}</div>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Late Fee:</span>
                      <div>{row.late_fee > 0 ? formatCurrency(row.late_fee, row.currency) : "—"}</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {ledgerRows.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <p>No rent payments recorded yet.</p>
            <p className="text-sm">Payments will appear here once the lease is active.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
