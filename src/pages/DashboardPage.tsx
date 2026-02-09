import { useState, useEffect } from "react";
import { Building2, Home, Users, MessageSquare, TrendingUp, AlertCircle, Globe, Wrench, CheckCircle, Clock, FileText, ClipboardList } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useProperty } from "@/context/PropertyContext";
import { getLandlordLeaseStats } from "@/services/leases.service";
import { getLandlordApplicationStats } from "@/services/applications.service";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { RentTrustScoreGauge } from "@/components/payments/RentTrustScoreGauge";
import {
  calculateDaysLate,
  calculateRentTrustScore,
  determineLedgerStatus,
} from "@/lib/payment-calculations";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
}

function StatCard({ title, value, icon: Icon, description }: StatCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground mt-1">{description}</p>
        )}
      </CardContent>
    </Card>
  );
}

function LandlordDashboard() {
  const { t } = useLanguage();
  const { properties, units, isLoading, error } = useProperty();
  const [leaseStats, setLeaseStats] = useState({
    total: 0,
    active: 0,
    pending: 0,
    expiringSoon: 0,
  });
  const [applicationStats, setApplicationStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    tourRequests: 0,
  });

  // Safe access with defaults
  const safeProperties = Array.isArray(properties) ? properties : [];
  const safeUnits = Array.isArray(units) ? units : [];

  // Calculate metrics
  const totalProperties = safeProperties.length;
  const totalUnits = safeUnits.length;
  const vacantUnits = safeUnits.filter((u) => u?.status === "vacant").length;
  const occupiedUnits = safeUnits.filter((u) => u?.status === "occupied").length;
  const maintenanceUnits = safeUnits.filter((u) => u?.status === "maintenance").length;
  const publishedUnits = safeUnits.filter((u) => u?.isPublished === true).length;
  const unpublishedUnits = totalUnits - publishedUnits;
  const occupancyRate = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 100) : 0;
  const activeConversations = 0; // Will be implemented with messaging

  // Load lease and application stats
  useEffect(() => {
    const loadStats = async () => {
      try {
        console.log("[Dashboard] Loading lease and application stats...");
        const [leases, applications] = await Promise.all([
          getLandlordLeaseStats(),
          getLandlordApplicationStats(),
        ]);
        console.log("[Dashboard] Lease stats:", leases);
        console.log("[Dashboard] Application stats:", applications);
        setLeaseStats(leases);
        setApplicationStats(applications);
      } catch (err) {
        console.error("Error loading stats:", err);
      }
    };
    loadStats();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <p className="text-destructive mb-4">{error}</p>
        <Button onClick={() => window.location.reload()}>Reload Page</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t("dashboard.title")}</h1>
        <p className="text-muted-foreground">
          {t("dashboard.welcomeBack")}
        </p>
      </div>

      {/* Top-level Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t("dashboard.totalProperties")}
          value={totalProperties}
          icon={Building2}
        />
        <StatCard
          title={t("dashboard.totalUnits")}
          value={totalUnits}
          icon={Home}
        />
        <StatCard
          title="Occupancy Rate"
          value={`${occupancyRate}%`}
          icon={TrendingUp}
          description={`${occupiedUnits} of ${totalUnits} units occupied`}
        />
        <StatCard
          title="Vacant Units"
          value={vacantUnits}
          icon={Home}
          description="Available for rent"
        />
      </div>

      {/* Unit Status Breakdown */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Published Units
            </CardTitle>
            <Globe className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{publishedUnits}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Live on the marketplace
            </p>
            {unpublishedUnits > 0 && (
              <Badge variant="outline" className="mt-2">
                {unpublishedUnits} not published
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Under Maintenance
            </CardTitle>
            <Wrench className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{maintenanceUnits}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Temporarily unavailable
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Unread Messages
            </CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeConversations}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Pending tenant inquiries
            </p>
            <Button asChild variant="link" className="px-0 mt-2 h-auto">
              <Link to="/messages">View messages →</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Applications & Leases */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Applications
            </CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{applicationStats.total}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Total applications received
            </p>
            <div className="flex gap-2 mt-3">
              {applicationStats.tourRequests > 0 && (
                <Badge variant="secondary">
                  {applicationStats.tourRequests} tour requests
                </Badge>
              )}
              {applicationStats.pending > 0 && (
                <Badge className="bg-orange-500">
                  {applicationStats.pending} pending
                </Badge>
              )}
            </div>
            <Button asChild variant="link" className="px-0 mt-2 h-auto">
              <Link to="/applications-manage">Manage applications →</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Leases
            </CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{leaseStats.active}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active lease agreements
            </p>
            <div className="flex gap-2 mt-3">
              {leaseStats.pending > 0 && (
                <Badge variant="secondary">
                  {leaseStats.pending} pending signature
                </Badge>
              )}
              {leaseStats.expiringSoon > 0 && (
                <Badge className="bg-yellow-500">
                  {leaseStats.expiringSoon} expiring soon
                </Badge>
              )}
            </div>
            <Button asChild variant="link" className="px-0 mt-2 h-auto">
              <Link to="/applications-manage">View leases →</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats & Actions */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Portfolio Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Portfolio Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm">Occupied</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{occupiedUnits}</span>
                <Badge variant="secondary">{occupancyRate}%</Badge>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Home className="h-4 w-4 text-blue-600" />
                <span className="text-sm">Vacant</span>
              </div>
              <span className="font-semibold">{vacantUnits}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-yellow-600" />
                <span className="text-sm">Maintenance</span>
              </div>
              <span className="font-semibold">{maintenanceUnits}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-green-600" />
                <span className="text-sm">Published</span>
              </div>
              <span className="font-semibold">{publishedUnits}</span>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.quickActions")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Manage your properties and tenants
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button asChild size="sm" className="w-full">
                <Link to="/properties">
                  <Building2 className="h-4 w-4 mr-2" />
                  Properties
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="w-full">
                <Link to="/units">
                  <Home className="h-4 w-4 mr-2" />
                  Units
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="w-full">
                <Link to="/tenants">
                  <Users className="h-4 w-4 mr-2" />
                  Tenants
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="w-full">
                <Link to="/applications-manage">
                  <ClipboardList className="h-4 w-4 mr-2" />
                  Applications
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="w-full col-span-2">
                <Link to="/messages">
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Messages
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alerts / Notifications */}
      {(vacantUnits > 0 || maintenanceUnits > 0) && (
        <Card className="border-yellow-200 bg-yellow-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-800">
              <AlertCircle className="h-5 w-5" />
              Attention Needed
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {vacantUnits > 0 && (
              <p className="text-sm text-yellow-700">
                You have <strong>{vacantUnits}</strong> vacant unit{vacantUnits > 1 ? 's' : ''}. Consider publishing {vacantUnits > 1 ? 'them' : 'it'} to attract tenants.
              </p>
            )}
            {maintenanceUnits > 0 && (
              <p className="text-sm text-yellow-700">
                <strong>{maintenanceUnits}</strong> unit{maintenanceUnits > 1 ? 's are' : ' is'} under maintenance. Update status when ready to rent.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function TenantDashboard() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [rentTrustScore, setRentTrustScore] = useState<{
    score: number;
    onTimeCount: number;
    lateCount: number;
    rejectedCount: number;
    totalPayments: number;
    isLoading: boolean;
  }>({
    score: 0,
    onTimeCount: 0,
    lateCount: 0,
    rejectedCount: 0,
    totalPayments: 0,
    isLoading: true,
  });

  // Load RentTrust Score from payment history
  useEffect(() => {
    const loadRentTrustScore = async () => {
      if (!user?.id) return;

      try {
        // Get all rent payments for tenant with proofs
        const { data: payments, error } = await supabase
          .from("payments")
          .select(`
            id,
            due_date,
            payment_proofs (
              paid_date,
              amount_paid,
              review_status
            )
          `)
          .eq("tenant_id", user.id)
          .eq("payment_type", "rent");

        if (error) throw error;

        // Calculate score using centralized function
        let onTimeCount = 0;
        let lateCount = 0;
        let rejectedCount = 0;

        const paymentData = (payments || []).map((p) => {
          const proof = p.payment_proofs?.[0];
          const status = determineLedgerStatus({
            paid_date: proof?.paid_date || null,
            amount_paid: proof?.amount_paid || null,
            due_date: p.due_date,
            review_status: proof?.review_status || null,
          });

          const daysLate = calculateDaysLate(proof?.paid_date || null, p.due_date);

          // Count by status
          if (status === "Paid on time") onTimeCount++;
          if (status === "Paid late") lateCount++;
          if (status === "Rejected") rejectedCount++;

          return {
            status,
            days_late: daysLate,
            due_date: p.due_date,
          };
        });

        const scoreResult = calculateRentTrustScore(paymentData);

        setRentTrustScore({
          score: scoreResult.score,
          onTimeCount,
          lateCount,
          rejectedCount,
          totalPayments: payments?.length || 0,
          isLoading: false,
        });
      } catch (err) {
        console.error("Error loading RentTrust Score:", err);
        setRentTrustScore((prev) => ({ ...prev, isLoading: false }));
      }
    };

    loadRentTrustScore();
  }, [user?.id]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t("dashboard.myHome")}</h1>
        <p className="text-muted-foreground">
          {t("dashboard.myHomeDesc")}
        </p>
      </div>

      {/* RentsNova Score Section */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              RentsNova Score
            </CardTitle>
            <CardDescription>Your rental payment reliability score</CardDescription>
          </CardHeader>
          <CardContent>
            {rentTrustScore.isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : rentTrustScore.totalPayments === 0 ? (
              <div className="text-center py-8">
                <div className="text-4xl font-bold text-muted-foreground mb-2">—</div>
                <p className="text-sm text-muted-foreground">
                  No payment history yet. Your RentsNova Score will appear here after your first rent payment.
                </p>
              </div>
            ) : (
              <RentTrustScoreGauge
                score={rentTrustScore.score}
                onTimeCount={rentTrustScore.onTimeCount}
                lateCount={rentTrustScore.lateCount}
                rejectedCount={rentTrustScore.rejectedCount}
                showDetails={true}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.currentRental")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              {t("dashboard.noRental")}
            </p>
            <Button asChild>
              <Link to="/listings">{t("nav.listings")}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              {t("nav.messages")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              {t("dashboard.noConversations")}
            </p>
            <Button asChild variant="outline">
              <Link to="/messages">View Messages</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              View your rent payment history and upload payment proofs.
            </p>
            <Button asChild>
              <Link to="/payments">View Payments</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();

  if (!user) return null;

  console.log("[DashboardPage] User role:", user.role);

  // FIXED: Agents now see the same dashboard as landlords
  if (user.role === "landlord" || user.role === "admin" || user.role === "agent") {
    console.log("[DashboardPage] Rendering LandlordDashboard for role:", user.role);
    return <LandlordDashboard />;
  }

  console.log("[DashboardPage] Rendering TenantDashboard");
  return <TenantDashboard />;
}
