import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getScoreCategory,
  getScoreCategoryColor,
} from "@/lib/payment-calculations";

interface RentTrustScoreGaugeProps {
  score: number; // 0-100
  onTimeCount?: number;
  lateCount?: number;
  rejectedCount?: number;
  className?: string;
  showDetails?: boolean;
}

export function RentTrustScoreGauge({
  score,
  onTimeCount = 0,
  lateCount = 0,
  rejectedCount = 0,
  className,
  showDetails = true,
}: RentTrustScoreGaugeProps) {
  const [animatedScore, setAnimatedScore] = useState(0);

  // Animate score on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimatedScore(score);
    }, 100);
    return () => clearTimeout(timer);
  }, [score]);

  // Calculate rotation angle (0-180 degrees for semi-circle)
  const rotation = (animatedScore / 100) * 180;

  // Get score category and color
  const category = getScoreCategory(score);
  const categoryColor = getScoreCategoryColor(score);

  // Gauge colors based on score ranges
  const getGaugeColor = (s: number): string => {
    if (s >= 90) return "#10b981"; // green-500
    if (s >= 75) return "#3b82f6"; // blue-500
    if (s >= 60) return "#eab308"; // yellow-500
    if (s >= 40) return "#f97316"; // orange-500
    return "#ef4444"; // red-500
  };

  const gaugeColor = getGaugeColor(score);

  return (
    <div className={cn("space-y-4", className)}>
      {/* Gauge */}
      <div className="relative w-full max-w-xs mx-auto">
        {/* SVG Gauge */}
        <svg
          viewBox="0 0 200 120"
          className="w-full h-auto"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Background arc (gray) */}
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="12"
            strokeLinecap="round"
          />

          {/* Colored arc (animated) */}
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke={gaugeColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray="251.2" // Full arc length
            strokeDashoffset={251.2 - (animatedScore / 100) * 251.2}
            className="transition-all duration-1000 ease-out"
          />

          {/* Needle */}
          <line
            x1="100"
            y1="100"
            x2="100"
            y2="30"
            stroke="#1f2937"
            strokeWidth="2"
            strokeLinecap="round"
            transform={`rotate(${rotation - 90} 100 100)`}
            className="transition-transform duration-1000 ease-out origin-center"
          />

          {/* Center dot */}
          <circle cx="100" cy="100" r="6" fill="#1f2937" />

          {/* Score labels */}
          <text
            x="20"
            y="115"
            fontSize="10"
            fill="#9ca3af"
            textAnchor="middle"
          >
            0
          </text>
          <text
            x="100"
            y="20"
            fontSize="10"
            fill="#9ca3af"
            textAnchor="middle"
          >
            50
          </text>
          <text
            x="180"
            y="115"
            fontSize="10"
            fill="#9ca3af"
            textAnchor="middle"
          >
            100
          </text>
        </svg>

        {/* Score display */}
        <div className="absolute inset-x-0 bottom-0 text-center pb-4">
          <div className={cn("text-4xl font-bold tabular-nums", categoryColor)}>
            {score}
          </div>
          <div className="text-sm text-muted-foreground font-medium mt-1">
            {category}
          </div>
        </div>
      </div>

      {/* Details */}
      {showDetails && (
        <div className="space-y-3">
          <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/50 p-3 rounded-md">
            <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <p>
              RentsNova Score measures payment reliability based on history. It's not a
              credit score and is only visible to you and your landlords.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-green-50 dark:bg-green-950 p-3 rounded-md border border-green-200 dark:border-green-800">
              <div className="text-2xl font-bold text-green-600">{onTimeCount}</div>
              <div className="text-xs text-muted-foreground mt-1">On Time</div>
            </div>
            <div className="bg-orange-50 dark:bg-orange-950 p-3 rounded-md border border-orange-200 dark:border-orange-800">
              <div className="text-2xl font-bold text-orange-600">{lateCount}</div>
              <div className="text-xs text-muted-foreground mt-1">Paid Late</div>
            </div>
            <div className="bg-red-50 dark:bg-red-950 p-3 rounded-md border border-red-200 dark:border-red-800">
              <div className="text-2xl font-bold text-red-600">{rejectedCount}</div>
              <div className="text-xs text-muted-foreground mt-1">Rejected</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
