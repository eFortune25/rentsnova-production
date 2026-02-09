import { useState, useEffect } from "react";
import {
  Shield,
  Users,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ChevronRight,
  BarChart3,
  Award,
  Calendar,
  Clock,
  User,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { getLandlordRentTrustStats, type LandlordRentTrustStats, type RentTrustScore } from "@/services/renttrust.service";

interface LandlordRentTrustDashboardProps {
  className?: string;
}

function getScoreColor(score: number): string {
  if (score >= 80) return "text-emerald-600";
  if (score >= 60) return "text-green-600";
  if (score >= 40) return "text-yellow-600";
  return "text-red-600";
}

function getScoreBgColor(score: number): string {
  if (score >= 80) return "bg-emerald-100 dark:bg-emerald-900/30";
  if (score >= 60) return "bg-green-100 dark:bg-green-900/30";
  if (score >= 40) return "bg-yellow-100 dark:bg-yellow-900/30";
  return "bg-red-100 dark:bg-red-900/30";
}

function getScoreRingColor(score: number): string {
  if (score >= 80) return "stroke-emerald-500";
  if (score >= 60) return "stroke-green-500";
  if (score >= 40) return "stroke-yellow-500";
  return "stroke-red-500";
}

function getScoreBgGradient(score: number): string {
  if (score >= 80) return "from-emerald-50 to-green-50 dark:from-emerald-950/30 dark:to-green-950/30";
  if (score >= 60) return "from-green-50 to-lime-50 dark:from-green-950/30 dark:to-lime-950/30";
  if (score >= 40) return "from-yellow-50 to-amber-50 dark:from-yellow-950/30 dark:to-amber-950/30";
  return "from-red-50 to-rose-50 dark:from-red-950/30 dark:to-rose-950/30";
}

function getScoreLabel(score: number): { label: string; color: string } {
  if (score >= 80) return { label: "Excellent", color: "text-emerald-600" };
  if (score >= 60) return { label: "Good", color: "text-green-600" };
  if (score >= 40) return { label: "Fair", color: "text-yellow-600" };
  return { label: "Risky", color: "text-red-600" };
}

function ScoreRing({ score, size = 120 }: { score: number; size?: number }) {
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const progress = score / 100;
  const strokeDashoffset = circumference - (progress * circumference);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg
        className="transform -rotate-90"
        width={size}
        height={size}
      >
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted/20"
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className={cn("transition-all duration-1000 ease-out", getScoreRingColor(score))}
          style={{
            strokeDasharray: circumference,
            strokeDashoffset: strokeDashoffset,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold">{score}</span>
        <span className="text-xs text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}

function TenantScoreFullCard({
  tenant,
}: {
  tenant: LandlordRentTrustStats["tenantScores"][0];
}) {
  const { score } = tenant;
  const scoreLabel = getScoreLabel(score.score);

  if (score.grade === "NEW") {
    return (
      <Card className="border-dashed">
        <CardContent className="py-8">
          <div className="text-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Shield className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-lg font-semibold text-muted-foreground">New Tenant</p>
            <p className="text-sm text-muted-foreground mt-1">
              {tenant.tenantName}'s RentsNova score will be calculated after their first payment
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className={cn("bg-gradient-to-br", getScoreBgGradient(score.score))}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                {tenant.tenantName}
              </CardTitle>
              <CardDescription>
                {tenant.propertyName} - {tenant.unitLabel}
              </CardDescription>
            </div>
            <div className={cn("px-3 py-1 rounded-full font-semibold", getScoreBgColor(score.score), getScoreColor(score.score))}>
              {scoreLabel.label}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Main Score Display */}
          <div className="flex items-center justify-center gap-8 py-4">
            <ScoreRing score={score.score} />
            <div className="text-center">
              <p className={cn("text-2xl font-bold", scoreLabel.color)}>
                {scoreLabel.label}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {score.onTimePercentage}% on-time rate
              </p>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white/60 dark:bg-gray-900/40 rounded-lg p-3 text-center">
              <CheckCircle2 className="h-5 w-5 text-green-600 mx-auto mb-1" />
              <p className="text-xl font-bold">{score.onTimePayments}</p>
              <p className="text-xs text-muted-foreground">On Time</p>
            </div>
            <div className="bg-white/60 dark:bg-gray-900/40 rounded-lg p-3 text-center">
              <Clock className="h-5 w-5 text-yellow-600 mx-auto mb-1" />
              <p className="text-xl font-bold">{score.latePayments}</p>
              <p className="text-xs text-muted-foreground">Late</p>
            </div>
            <div className="bg-white/60 dark:bg-gray-900/40 rounded-lg p-3 text-center">
              <Award className="h-5 w-5 text-purple-600 mx-auto mb-1" />
              <p className="text-xl font-bold">{score.consecutiveOnTime}</p>
              <p className="text-xs text-muted-foreground">Current Streak</p>
            </div>
            <div className="bg-white/60 dark:bg-gray-900/40 rounded-lg p-3 text-center">
              <Calendar className="h-5 w-5 text-blue-600 mx-auto mb-1" />
              <p className="text-xl font-bold">{score.tenancyMonths}</p>
              <p className="text-xs text-muted-foreground">Months</p>
            </div>
          </div>

          {/* Risk Assessment - Simplified */}
          <div className={cn(
            "p-4 rounded-lg",
            score.score >= 60 ? "bg-green-100/80 dark:bg-green-950/50" :
            score.score >= 40 ? "bg-yellow-100/80 dark:bg-yellow-950/50" :
            "bg-red-100/80 dark:bg-red-950/50"
          )}>
            <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
              {score.score >= 60 ? (
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
              )}
              Assessment
            </h4>
            <p className="text-sm text-muted-foreground">
              {score.score >= 80 ? (
                "Excellent tenant with consistent on-time payments. Very low risk."
              ) : score.score >= 60 ? (
                "Good tenant with reliable payment history. Low risk."
              ) : score.score >= 40 ? (
                "Fair payment record. Consider sending payment reminders before due dates."
              ) : (
                "Payment challenges detected. Proactive communication recommended."
              )}
            </p>
          </div>

          {/* Additional Stats */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="bg-white/60 dark:bg-gray-900/40 rounded-lg p-3">
              <p className="text-muted-foreground">Avg. Days Late</p>
              <p className="text-lg font-semibold">{score.averageDaysLate} days</p>
            </div>
            <div className="bg-white/60 dark:bg-gray-900/40 rounded-lg p-3">
              <p className="text-muted-foreground">Total Payments</p>
              <p className="text-lg font-semibold">{score.totalPayments}</p>
            </div>
          </div>
        </CardContent>
      </div>
    </Card>
  );
}

function TenantScoreCard({
  tenant,
  isSelected,
  onClick,
}: {
  tenant: LandlordRentTrustStats["tenantScores"][0];
  isSelected: boolean;
  onClick: () => void;
}) {
  const { score } = tenant;
  const scoreLabel = getScoreLabel(score.score);

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full text-left p-4 rounded-lg border-2 transition-all hover:shadow-md",
        isSelected ? "border-primary bg-primary/5 ring-2 ring-primary/20" :
        score.grade === "NEW" ? "border-gray-200 dark:border-gray-700" :
        score.score >= 60 ? "border-green-200 dark:border-green-800" :
        score.score >= 40 ? "border-yellow-200 dark:border-yellow-800" :
        "border-red-200 dark:border-red-800"
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className={cn(
            "h-10 w-10 rounded-full flex items-center justify-center flex-shrink-0",
            isSelected ? "bg-primary/20" : getScoreBgColor(score.score)
          )}>
            <Shield className={cn("h-5 w-5", isSelected ? "text-primary" : getScoreColor(score.score))} />
          </div>
          <div className="min-w-0">
            <p className="font-medium truncate">{tenant.tenantName}</p>
            <p className="text-sm text-muted-foreground truncate">
              {tenant.propertyName} - {tenant.unitLabel}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {score.grade === "NEW" ? (
            <Badge variant="outline" className="bg-gray-100 text-gray-600">NEW</Badge>
          ) : (
            <div className={cn("flex items-center gap-2 px-3 py-1 rounded-full", getScoreBgColor(score.score))}>
              <span className={cn("font-bold", getScoreColor(score.score))}>{score.score}</span>
              <span className={cn("text-xs", getScoreColor(score.score))}>{scoreLabel.label}</span>
            </div>
          )}
          <ChevronRight className={cn("h-4 w-4", isSelected ? "text-primary" : "text-muted-foreground")} />
        </div>
      </div>
    </button>
  );
}

export function LandlordRentTrustDashboard({ className }: LandlordRentTrustDashboardProps) {
  const [stats, setStats] = useState<LandlordRentTrustStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);

  useEffect(() => {
    const loadStats = async () => {
      setIsLoading(true);
      try {
        const data = await getLandlordRentTrustStats();
        setStats(data);
        // Auto-select first tenant if available
        if (data.tenantScores.length > 0) {
          setSelectedTenantId(data.tenantScores[0].tenantId);
        }
      } catch (error) {
        console.error("Error loading RentTrust stats:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadStats();
  }, []);

  const selectedTenant = stats?.tenantScores.find(t => t.tenantId === selectedTenantId) || null;

  if (isLoading) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (!stats || stats.totalTenants === 0) {
    return (
      <Card className={cn("border-dashed", className)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-muted-foreground" />
            RentsNova Scores
          </CardTitle>
          <CardDescription>Your rental payment reliability score</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Users className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground">No active tenants found</p>
            <p className="text-sm text-muted-foreground mt-1">
              RentsNova scores will appear here once you have active leases
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const avgLabel = getScoreLabel(stats.averageTenantScore);

  return (
    <div className={cn("space-y-6", className)}>
      {/* Overview Stats */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            RentsNova Dashboard
          </CardTitle>
          <CardDescription>
            Your rental payment reliability score
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg p-4 text-center">
              <BarChart3 className="h-6 w-6 text-primary mx-auto mb-2" />
              <p className="text-2xl font-bold">{stats.averageTenantScore}</p>
              <p className="text-xs text-muted-foreground">Avg. Score</p>
              <p className={cn("text-xs font-medium mt-1", avgLabel.color)}>{avgLabel.label}</p>
            </div>
            <div className="bg-gradient-to-br from-green-100 to-green-50 dark:from-green-900/30 dark:to-green-950/20 rounded-lg p-4 text-center">
              <CheckCircle2 className="h-6 w-6 text-green-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-green-600">{stats.tenantsWithGoodScore}</p>
              <p className="text-xs text-muted-foreground">Good Standing</p>
              <p className="text-xs text-green-600 mt-1">Score 60+</p>
            </div>
            <div className="bg-gradient-to-br from-red-100 to-red-50 dark:from-red-900/30 dark:to-red-950/20 rounded-lg p-4 text-center">
              <AlertTriangle className="h-6 w-6 text-red-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-red-600">{stats.tenantsAtRisk}</p>
              <p className="text-xs text-muted-foreground">At Risk</p>
              <p className="text-xs text-red-600 mt-1">Score &lt;40</p>
            </div>
            <div className="bg-gradient-to-br from-blue-100 to-blue-50 dark:from-blue-900/30 dark:to-blue-950/20 rounded-lg p-4 text-center">
              <TrendingUp className="h-6 w-6 text-blue-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-blue-600">{stats.collectionRate}%</p>
              <p className="text-xs text-muted-foreground">Collection Rate</p>
              <p className="text-xs text-blue-600 mt-1">Total collected</p>
            </div>
          </div>

          {/* Tips */}
          {stats.tenantsAtRisk > 0 && (
            <div className="mt-4 bg-red-50 dark:bg-red-950/30 rounded-lg p-4 border border-red-200 dark:border-red-800">
              <h4 className="font-semibold text-sm text-red-700 dark:text-red-400 flex items-center gap-2 mb-2">
                <AlertTriangle className="h-4 w-4" />
                Action Recommended
              </h4>
              <p className="text-sm text-red-600 dark:text-red-400">
                You have {stats.tenantsAtRisk} tenant{stats.tenantsAtRisk > 1 ? 's' : ''} with low scores.
                Select them below to view details and consider reaching out.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tenant Selector and Score Display */}
      <Card className="border-2 border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Tenant RentsNova Score
          </CardTitle>
          <CardDescription>
            Select a tenant to view their score details
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Dropdown Selector */}
          <div className="space-y-2">
            <Label htmlFor="tenant-selector">Select Tenant</Label>
            <Select
              value={selectedTenantId || ""}
              onValueChange={setSelectedTenantId}
            >
              <SelectTrigger id="tenant-selector" className="w-full h-12">
                <SelectValue placeholder="Choose a tenant to view their score..." />
              </SelectTrigger>
              <SelectContent>
                {stats.tenantScores.map((tenant) => {
                  const label = getScoreLabel(tenant.score.score);
                  return (
                    <SelectItem key={tenant.tenantId} value={tenant.tenantId}>
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "h-6 w-6 rounded-full flex items-center justify-center",
                          getScoreBgColor(tenant.score.score)
                        )}>
                          <Shield className={cn("h-3 w-3", getScoreColor(tenant.score.score))} />
                        </div>
                        <span className="font-medium">{tenant.tenantName}</span>
                        <span className="text-muted-foreground">-</span>
                        <span className="text-sm text-muted-foreground">{tenant.propertyName}, {tenant.unitLabel}</span>
                        <Badge variant="outline" className={cn("ml-auto", getScoreColor(tenant.score.score))}>
                          {tenant.score.grade === "NEW" ? "NEW" : `${tenant.score.score} - ${label.label}`}
                        </Badge>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          {/* Tenant Cards for Quick Selection */}
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-3">Or click a tenant card:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {stats.tenantScores.map((tenant) => (
                <TenantScoreCard
                  key={tenant.tenantId}
                  tenant={tenant}
                  isSelected={selectedTenantId === tenant.tenantId}
                  onClick={() => setSelectedTenantId(tenant.tenantId)}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Selected Tenant Full Score Card */}
      {selectedTenant && (
        <TenantScoreFullCard tenant={selectedTenant} />
      )}
    </div>
  );
}
