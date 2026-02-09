import { useState, useEffect } from "react";
import { Building2, Home, Users, TrendingUp, Globe, UserPlus, Activity, MessageSquare, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
  trend?: string;
}

function StatCard({ title, value, icon: Icon, description, trend }: StatCardProps) {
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
        {trend && (
          <Badge variant="secondary" className="mt-2">
            {trend}
          </Badge>
        )}
      </CardContent>
    </Card>
  );
}

interface PlatformMetrics {
  totalLandlords: number;
  totalTenants: number;
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  publishedUnits: number;
  newLandlordsThisMonth: number;
  newTenantsThisMonth: number;
}

export function AdminDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<PlatformMetrics>({
    totalLandlords: 0,
    totalTenants: 0,
    totalProperties: 0,
    totalUnits: 0,
    occupiedUnits: 0,
    vacantUnits: 0,
    publishedUnits: 0,
    newLandlordsThisMonth: 0,
    newTenantsThisMonth: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  // Redirect if not admin
  useEffect(() => {
    if (user && user.role !== "admin") {
      navigate("/dashboard");
    }
  }, [user, navigate]);

  // Fetch platform-wide metrics
  useEffect(() => {
    async function fetchMetrics() {
      setIsLoading(true);
      try {
        // Get all profiles count by role
        const { data: profiles } = await supabase
          .from("profiles")
          .select("role, created_at");

        const landlords = profiles?.filter(p => p.role === "landlord") || [];
        const tenants = profiles?.filter(p => p.role === "tenant") || [];

        // Get new signups this month
        const now = new Date();
        const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        const newLandlords = landlords.filter(p =>
          new Date(p.created_at) >= firstDayOfMonth
        ).length;

        const newTenants = tenants.filter(p =>
          new Date(p.created_at) >= firstDayOfMonth
        ).length;

        // Get all properties
        const { data: properties } = await supabase
          .from("properties")
          .select("id");

        // Get all units
        const { data: units } = await supabase
          .from("units")
          .select("status, is_published");

        const occupied = units?.filter(u => u.status === "occupied").length || 0;
        const vacant = units?.filter(u => u.status === "vacant").length || 0;
        const published = units?.filter(u => u.is_published === true).length || 0;

        setMetrics({
          totalLandlords: landlords.length,
          totalTenants: tenants.length,
          totalProperties: properties?.length || 0,
          totalUnits: units?.length || 0,
          occupiedUnits: occupied,
          vacantUnits: vacant,
          publishedUnits: published,
          newLandlordsThisMonth: newLandlords,
          newTenantsThisMonth: newTenants,
        });
      } catch (error) {
        console.error("Error fetching admin metrics:", error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchMetrics();
  }, []);

  const platformOccupancyRate = metrics.totalUnits > 0
    ? Math.round((metrics.occupiedUnits / metrics.totalUnits) * 100)
    : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-muted-foreground">
            Platform-wide metrics and insights
          </p>
        </div>
        <Badge variant="default" className="bg-purple-600">
          Admin Access
        </Badge>
      </div>

      {/* Platform Overview - Top Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Landlords"
          value={metrics.totalLandlords}
          icon={Building2}
          trend={`+${metrics.newLandlordsThisMonth} this month`}
        />
        <StatCard
          title="Total Tenants"
          value={metrics.totalTenants}
          icon={Users}
          trend={`+${metrics.newTenantsThisMonth} this month`}
        />
        <StatCard
          title="Total Properties"
          value={metrics.totalProperties}
          icon={Building2}
          description="Across all landlords"
        />
        <StatCard
          title="Total Units"
          value={metrics.totalUnits}
          icon={Home}
          description="Platform-wide"
        />
      </div>

      {/* Occupancy & Availability */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Platform Occupancy
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{platformOccupancyRate}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {metrics.occupiedUnits} of {metrics.totalUnits} units occupied
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Published Units
            </CardTitle>
            <Globe className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{metrics.publishedUnits}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Live on marketplace
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Vacant Units
            </CardTitle>
            <Home className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{metrics.vacantUnits}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Available for rent
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Growth & Activity */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* New Signups This Month */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              New Signups This Month
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-purple-600" />
                <span className="text-sm">New Landlords</span>
              </div>
              <span className="font-semibold text-lg">{metrics.newLandlordsThisMonth}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-blue-600" />
                <span className="text-sm">New Tenants</span>
              </div>
              <span className="font-semibold text-lg">{metrics.newTenantsThisMonth}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t">
              <span className="text-sm font-medium">Total New Users</span>
              <Badge variant="default" className="bg-green-600">
                +{metrics.newLandlordsThisMonth + metrics.newTenantsThisMonth}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Platform Health */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Platform Health
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm">Occupancy Rate</span>
              <Badge variant={platformOccupancyRate > 70 ? "default" : "secondary"}
                className={platformOccupancyRate > 70 ? "bg-green-600" : ""}>
                {platformOccupancyRate}%
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Published Units</span>
              <Badge variant="secondary">
                {metrics.publishedUnits} / {metrics.totalUnits}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Active Landlords</span>
              <Badge variant="secondary">
                {metrics.totalLandlords}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Platform Users</span>
              <Badge variant="default" className="bg-purple-600">
                {metrics.totalLandlords + metrics.totalTenants}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Admin Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Button asChild variant="outline" className="w-full">
              <Link to="/properties">
                <Building2 className="h-4 w-4 mr-2" />
                View Properties
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link to="/units">
                <Home className="h-4 w-4 mr-2" />
                View Units
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link to="/tenants">
                <Users className="h-4 w-4 mr-2" />
                View Tenants
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link to="/messages">
                <MessageSquare className="h-4 w-4 mr-2" />
                View Messages
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Platform Alerts */}
      {metrics.vacantUnits > metrics.occupiedUnits && (
        <Card className="border-yellow-200 bg-yellow-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-800">
              <AlertCircle className="h-5 w-5" />
              Platform Alert
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-yellow-700">
              Platform has more vacant units ({metrics.vacantUnits}) than occupied units ({metrics.occupiedUnits}).
              Occupancy rate is {platformOccupancyRate}%. Consider marketing campaigns to attract more tenants.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
