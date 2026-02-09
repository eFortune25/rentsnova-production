import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  getPaymentCalendar,
  type CalendarPayment,
  type Payment,
  type PaymentStatus,
} from "@/services/payments.service";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface PaymentCalendarProps {
  userType: "tenant" | "landlord";
  onPaymentClick?: (payment: Payment) => void;
  leaseId?: string; // Optional lease filter for landlords with multiple leases
}

// V1 Status Color System (aligned with RentPaymentLedger)
const STATUS_COLORS: Record<PaymentStatus, string> = {
  // Phase 1 v1 statuses (matching ledger)
  UPCOMING: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200",
  DUE: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  LATE: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  PAID: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  REJECTED: "bg-red-200 text-red-900 dark:bg-red-800 dark:text-red-100",
  // Phase 1 proof workflow statuses
  proof_uploaded: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  rejected: "bg-red-200 text-red-900 dark:bg-red-800 dark:text-red-100",
  // Old statuses (fallback)
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  paid: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  partial: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  overdue: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  cancelled: "bg-gray-300 text-gray-600 dark:bg-gray-700 dark:text-gray-400",
};

const STATUS_LABELS: Record<PaymentStatus, string> = {
  UPCOMING: "Upcoming",
  DUE: "Due",
  LATE: "Late",
  PENDING: "Pending Approval",
  PAID: "Paid",
  REJECTED: "Rejected",
  proof_uploaded: "Proof Uploaded",
  approved: "Approved",
  rejected: "Rejected",
  pending: "Pending",
  paid: "Paid",
  partial: "Partial",
  overdue: "Overdue",
  cancelled: "Cancelled",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export function PaymentCalendar({ userType, onPaymentClick, leaseId }: PaymentCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [calendarData, setCalendarData] = useState<CalendarPayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<CalendarPayment | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1; // 1-12

  const loadCalendarData = async () => {
    try {
      setIsLoading(true);
      const data = await getPaymentCalendar(year, month, userType, leaseId);
      setCalendarData(data);
    } catch (error) {
      console.error("Error loading calendar:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: year and month derived from currentDate
  useEffect(() => {
    loadCalendarData();
  }, [year, month, leaseId]);

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 2, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const getDaysInMonth = () => {
    return new Date(year, month, 0).getDate();
  };

  const getFirstDayOfMonth = () => {
    return new Date(year, month - 1, 1).getDay();
  };

  const getPaymentForDate = (day: number): CalendarPayment | undefined => {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return calendarData.find(p => p.date === dateStr);
  };

  const isToday = (day: number) => {
    const today = new Date();
    return (
      day === today.getDate() &&
      month === today.getMonth() + 1 &&
      year === today.getFullYear()
    );
  };

  const handleDateClick = (payment: CalendarPayment) => {
    setSelectedDate(payment);
    setShowDetailsDialog(true);
  };

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat("fr-FR").format(amount);
  };

  const renderCalendarDays = () => {
    const daysInMonth = getDaysInMonth();
    const firstDay = getFirstDayOfMonth();
    const days: JSX.Element[] = [];

    // Empty cells before first day
    for (let i = 0; i < firstDay; i++) {
      days.push(
        <div key={`empty-${i}`} className="aspect-square p-1" />
      );
    }

    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const payment = getPaymentForDate(day);
      const isTodayDate = isToday(day);

      days.push(
        <div
          key={day}
          className={cn(
            "aspect-square p-1 relative group cursor-pointer transition-all",
            isTodayDate && "ring-2 ring-primary ring-inset rounded-lg"
          )}
          onClick={() => payment && handleDateClick(payment)}
        >
          <div
            className={cn(
              "h-full rounded-lg flex flex-col items-center justify-center text-sm font-medium transition-all",
              payment
                ? cn(
                    STATUS_COLORS[payment.status] || "bg-gray-100 dark:bg-gray-800",
                    "hover:scale-105 hover:shadow-md"
                  )
                : "hover:bg-muted/50"
            )}
          >
            <span className={cn(
              isTodayDate && !payment && "text-primary font-bold"
            )}>
              {day}
            </span>
            {payment && (
              <span className="text-xs mt-0.5 font-normal opacity-90">
                {payment.payments.length}
              </span>
            )}
          </div>

          {/* Tooltip on hover */}
          {payment && (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-popover border rounded shadow-lg text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-10">
              <p className="font-medium">{STATUS_LABELS[payment.status]}</p>
              {userType === "landlord" && payment.payments.length === 1 && payment.payments[0].tenant && (
                <p className="text-primary font-medium">{payment.payments[0].tenant.full_name}</p>
              )}
              <p>{formatAmount(payment.totalAmount)} XAF</p>
              {payment.payments.length > 1 && (
                <p className="text-muted-foreground">{payment.payments.length} payments</p>
              )}
            </div>
          )}
        </div>
      );
    }

    return days;
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <CalendarIcon className="h-5 w-5" />
              Payment Calendar
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={goToToday}
                className="hidden sm:flex"
              >
                Today
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={goToPreviousMonth}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="min-w-[140px] text-center font-semibold">
                {MONTHS[month - 1]} {year}
              </div>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={goToNextMonth}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <>
              {/* Calendar Grid */}
              <div className="space-y-2">
                {/* Weekday headers */}
                <div className="grid grid-cols-7 gap-1 mb-2">
                  {WEEKDAYS.map((day) => (
                    <div
                      key={day}
                      className="text-center text-sm font-medium text-muted-foreground py-2"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                {/* Calendar days */}
                <div className="grid grid-cols-7 gap-1">
                  {renderCalendarDays()}
                </div>
              </div>

              {/* Legend - v1 Colors */}
              <div className="mt-6 pt-4 border-t">
                <p className="text-sm font-medium mb-3">Status Legend:</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 rounded bg-gray-100 border border-gray-300 dark:bg-gray-800 dark:border-gray-600" />
                    <span className="text-xs">Upcoming</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 rounded bg-red-100 border border-red-300 dark:bg-red-900 dark:border-red-700" />
                    <span className="text-xs">Overdue</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 rounded bg-yellow-100 border border-yellow-300 dark:bg-yellow-900 dark:border-yellow-700" />
                    <span className="text-xs">Pending Review</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 rounded bg-green-100 border border-green-300 dark:bg-green-900 dark:border-green-700" />
                    <span className="text-xs">Paid on Time</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 rounded bg-orange-100 border border-orange-300 dark:bg-orange-900 dark:border-orange-700" />
                    <span className="text-xs">Paid Late</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 rounded bg-red-200 border border-red-400 dark:bg-red-800 dark:border-red-600" />
                    <span className="text-xs">Rejected</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Payment Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              Payments on {selectedDate && new Date(selectedDate.date).toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric"
              })}
            </DialogTitle>
            <DialogDescription>
              {selectedDate?.payments.length} payment{selectedDate?.payments.length !== 1 ? "s" : ""} • Total: {selectedDate && formatAmount(selectedDate.totalAmount)} XAF
            </DialogDescription>
          </DialogHeader>

          {selectedDate && (
            <div className="space-y-3 max-h-[400px] overflow-y-auto">
              {selectedDate.payments.map((payment) => (
                <div
                  key={payment.id}
                  className={cn(
                    "p-4 rounded-lg border-2 cursor-pointer hover:shadow-md transition-all",
                    STATUS_COLORS[payment.status]?.includes("bg-green") && "border-green-500",
                    STATUS_COLORS[payment.status]?.includes("bg-red") && "border-red-500",
                    STATUS_COLORS[payment.status]?.includes("bg-yellow") && "border-yellow-500",
                    STATUS_COLORS[payment.status]?.includes("bg-orange") && "border-orange-500",
                    STATUS_COLORS[payment.status]?.includes("bg-gray") && "border-gray-300"
                  )}
                  onClick={() => {
                    if (onPaymentClick) {
                      onPaymentClick(payment);
                      setShowDetailsDialog(false);
                    }
                  }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-semibold">
                        {payment.period_label || payment.payment_type}
                      </p>
                      {userType === "landlord" && payment.tenant && (
                        <p className="text-sm font-medium text-primary">
                          {payment.tenant.full_name}
                        </p>
                      )}
                      {payment.unit && (
                        <p className="text-sm text-muted-foreground">
                          {payment.unit.label} - {payment.unit.property?.name}
                        </p>
                      )}
                    </div>
                    <Badge variant="outline" className={STATUS_COLORS[payment.status]}>
                      {STATUS_LABELS[payment.status]}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-bold">
                      {formatAmount(payment.amount)} XAF
                    </span>
                    {payment.days_late > 0 && (
                      <span className="text-sm text-red-600 font-medium">
                        {payment.days_late} days late
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
