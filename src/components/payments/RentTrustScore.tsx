import { useState, useEffect } from "react";
import {
  Shield,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Award,
  Calendar,
  Loader2,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getTenantRentTrustScore, type RentTrustScore } from "@/services/renttrust.service";

interface RentTrustScoreCardProps {
  tenantId?: string;
  compact?: boolean;
  className?: string;
}

function getScoreRingColor(score: number): string {
  if (score >= 90) return "stroke-emerald-500";
  if (score >= 75) return "stroke-green-500";
  if (score >= 50) return "stroke-yellow-500";
  return "stroke-red-500";
}

function getScoreBgGradient(score: number): string {
  if (score >= 90) return "from-emerald-50 to-green-50 dark:from-emerald-950/30 dark:to-green-950/30";
  if (score >= 75) return "from-green-50 to-lime-50 dark:from-green-950/30 dark:to-lime-950/30";
  if (score >= 50) return "from-yellow-50 to-amber-50 dark:from-yellow-950/30 dark:to-amber-950/30";
  return "from-red-50 to-rose-50 dark:from-red-950/30 dark:to-rose-950/30";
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

export function RentTrustScoreCard({ tenantId, compact = false, className }: RentTrustScoreCardProps) {
  const [score, setScore] = useState<RentTrustScore | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadScore = async () => {
      setIsLoading(true);
      try {
        const scoreData = await getTenantRentTrustScore(tenantId);
        setScore(scoreData);
      } catch (error) {
        console.error("Error loading RentTrust score:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadScore();
  }, [tenantId]);

  if (isLoading) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (!score || score.label === "NEW") {
    return (
      <Card className={cn("border-dashed", className)}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-muted-foreground" />
            RentsNova Score
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Shield className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-lg font-semibold text-muted-foreground">New Tenant</p>
            <p className="text-sm text-muted-foreground mt-1">
              Your RentsNova Score will be calculated after your first payment
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (compact) {
    return (
      <Card className={cn("overflow-hidden", className)}>
        <div className={cn("bg-gradient-to-br p-4", getScoreBgGradient(score.score))}>
          <div className="flex items-center gap-4">
            <ScoreRing score={score.score} size={80} />
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Shield className="h-4 w-4" />
                <span className="font-semibold">RentsNova Score</span>
              </div>
              <p className={cn("text-lg font-bold", score.labelColor)}>
                {score.label}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {score.onTimePercentage}% on-time payments
              </p>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className={cn("bg-gradient-to-br", getScoreBgGradient(score.score))}>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            RentsNova Score
          </CardTitle>
          <CardDescription>Your rental payment reliability score</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Main Score Display */}
          <div className="flex items-center justify-center gap-8 py-4">
            <ScoreRing score={score.score} />
            <div className="text-center">
              <p className={cn("text-2xl font-bold", score.labelColor)}>
                {score.label}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {score.onTimePercentage}% on-time rate
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                {score.historyNote}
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
              <p className="text-xs text-muted-foreground">Late (-10 each)</p>
            </div>
            <div className="bg-white/60 dark:bg-gray-900/40 rounded-lg p-3 text-center">
              <XCircle className="h-5 w-5 text-red-600 mx-auto mb-1" />
              <p className="text-xl font-bold">{score.overduePayments}</p>
              <p className="text-xs text-muted-foreground">Overdue (-20 each)</p>
            </div>
            <div className="bg-white/60 dark:bg-gray-900/40 rounded-lg p-3 text-center">
              <Award className="h-5 w-5 text-purple-600 mx-auto mb-1" />
              <p className="text-xl font-bold">{score.consecutiveOnTime}</p>
              <p className="text-xs text-muted-foreground">Current Streak</p>
            </div>
          </div>

          {/* Improvement Tips - Show when score is not excellent */}
          {score.score < 90 && (
            <div className="bg-white/60 dark:bg-gray-900/40 rounded-lg p-4">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-3">
                <TrendingUp className="h-4 w-4 text-primary" />
                How to Improve Your Score
              </h4>
              <ul className="text-sm text-muted-foreground space-y-2">
                {score.latePayments > 0 && (
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 text-green-600 flex-shrink-0" />
                    <span>Pay rent on or before the due date to avoid -10 penalty per late payment</span>
                  </li>
                )}
                {score.overduePayments > 0 && (
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 mt-0.5 text-red-600 flex-shrink-0" />
                    <span>Clear overdue payments to remove -20 penalty per overdue</span>
                  </li>
                )}
                {score.consecutiveOnTime < 3 && (
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 text-green-600 flex-shrink-0" />
                    <span>Build a streak of consecutive on-time payments</span>
                  </li>
                )}
                <li className="flex items-start gap-2">
                  <Calendar className="h-4 w-4 mt-0.5 text-blue-600 flex-shrink-0" />
                  <span>Set up payment reminders a few days before due dates</span>
                </li>
              </ul>
            </div>
          )}

          {/* Excellent Score Message */}
          {score.score >= 90 && (
            <div className="bg-emerald-100/80 dark:bg-emerald-950/50 rounded-lg p-4 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
              <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                Excellent! You have a perfect payment record.
              </p>
              <p className="text-sm text-emerald-600 dark:text-emerald-500 mt-1">
                Keep paying on time to maintain your score!
              </p>
            </div>
          )}
        </CardContent>
      </div>
    </Card>
  );
}
