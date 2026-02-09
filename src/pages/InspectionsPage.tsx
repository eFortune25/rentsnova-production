import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ClipboardCheck,
  Plus,
  Search,
  Filter,
  Eye,
  Trash2,
  FileText,
  Video,
  Calendar,
  Building2,
  Home,
  User,
  Lock,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/context/AuthContext";
import {
  getInspections,
  deleteInspection,
  type Inspection,
  type InspectionStatus,
  type InspectionType,
} from "@/services/inspections.service";

export function InspectionsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [inspectionToDelete, setInspectionToDelete] = useState<Inspection | null>(null);

  useEffect(() => {
    loadInspections();
  }, []);

  const loadInspections = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getInspections();
      setInspections(data);
    } catch (err) {
      console.error("Error loading inspections:", err);
      setError("Failed to load inspections");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!inspectionToDelete) return;

    try {
      await deleteInspection(inspectionToDelete.id);
      setInspections((prev) => prev.filter((i) => i.id !== inspectionToDelete.id));
      setDeleteDialogOpen(false);
      setInspectionToDelete(null);
    } catch (err) {
      console.error("Error deleting inspection:", err);
    }
  };

  const filteredInspections = inspections.filter((inspection) => {
    const matchesSearch =
      searchQuery === "" ||
      inspection.property?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inspection.unit?.label?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "all" || inspection.status === statusFilter;

    const matchesType = typeFilter === "all" || inspection.type === typeFilter;

    return matchesSearch && matchesStatus && matchesType;
  });

  const getStatusBadge = (status: InspectionStatus) => {
    switch (status) {
      case "DRAFT":
        return <Badge variant="secondary">Draft</Badge>;
      case "SUBMITTED":
        return <Badge className="bg-blue-500">Awaiting Tenant</Badge>;
      case "TENANT_SIGNED":
        return <Badge className="bg-orange-500">Awaiting Landlord</Badge>;
      case "LOCKED":
        return <Badge className="bg-green-600">Locked</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getTypeBadge = (type: InspectionType) => {
    switch (type) {
      case "CHECK_IN":
        return <Badge className="bg-emerald-500">Check-In</Badge>;
      case "CHECK_OUT":
        return <Badge className="bg-orange-500">Check-Out</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  const canDelete = (inspection: Inspection) => {
    return inspection.status === "DRAFT" &&
      (inspection.created_by === user?.id || user?.role === "landlord");
  };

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6" />
            Inspections
          </h1>
          <p className="text-muted-foreground">
            Video check-in and check-out inspections for unit conditions
          </p>
        </div>
        {/* Only landlords and agents can create inspections */}
        {(user?.role === "landlord" || user?.role === "agent") && (
          <Button onClick={() => navigate("/inspections/new")}>
            <Plus className="h-4 w-4 mr-2" />
            New Inspection
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by property or unit..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="CHECK_IN">Check-In</SelectItem>
            <SelectItem value="CHECK_OUT">Check-Out</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="DRAFT">Draft</SelectItem>
            <SelectItem value="SUBMITTED">Awaiting Tenant</SelectItem>
            <SelectItem value="TENANT_SIGNED">Awaiting Landlord</SelectItem>
            <SelectItem value="LOCKED">Locked</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Error */}
      {error && (
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <p className="text-destructive">{error}</p>
            <Button variant="outline" className="mt-2" onClick={loadInspections}>
              Try Again
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {!error && filteredInspections.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <ClipboardCheck className="h-16 w-16 text-muted-foreground/30 mb-4" />
            <h3 className="text-xl font-semibold mb-2">No inspections yet</h3>
            <p className="text-muted-foreground text-center mb-6 max-w-md">
              {inspections.length === 0
                ? user?.role === "tenant"
                  ? "Your landlord or agent will create inspections when you move in or out."
                  : "Create your first inspection to document unit condition at move-in or move-out."
                : "No inspections match your current filters."}
            </p>
            {/* Only show create button for landlords and agents */}
            {inspections.length === 0 && (user?.role === "landlord" || user?.role === "agent") && (
              <Button onClick={() => navigate("/inspections/new")}>
                <Plus className="h-4 w-4 mr-2" />
                Create First Inspection
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Inspections Grid */}
      {filteredInspections.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredInspections.map((inspection) => (
            <Card
              key={inspection.id}
              className="hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => navigate(`/inspections/${inspection.id}`)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">
                      {inspection.property?.name || "Unknown Property"}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Home className="h-3 w-3" />
                      {inspection.unit?.label || "Unknown Unit"}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1">
                    {getTypeBadge(inspection.type)}
                    {getStatusBadge(inspection.status)}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Tenant */}
                {inspection.tenant && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <User className="h-4 w-4" />
                    <span>{inspection.tenant.full_name || inspection.tenant.email}</span>
                  </div>
                )}

                {/* Date */}
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>
                    {new Date(inspection.created_at).toLocaleDateString()}
                  </span>
                </div>

                {/* Status indicators */}
                <div className="flex items-center gap-3 pt-2 border-t">
                  {inspection.status === "LOCKED" && (
                    <div className="flex items-center gap-1 text-xs text-green-600">
                      <Lock className="h-3 w-3" />
                      Finalized
                    </div>
                  )}
                  {inspection.status === "SUBMITTED" && (
                    <div className="flex items-center gap-1 text-xs text-blue-600">
                      <Send className="h-3 w-3" />
                      Awaiting Tenant
                    </div>
                  )}
                  {inspection.status === "TENANT_SIGNED" && (
                    <div className="flex items-center gap-1 text-xs text-orange-600">
                      <FileText className="h-3 w-3" />
                      Awaiting Landlord
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div
                  className="flex items-center gap-2 pt-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => navigate(`/inspections/${inspection.id}`)}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    View
                  </Button>
                  {canDelete(inspection) && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => {
                        setInspectionToDelete(inspection);
                        setDeleteDialogOpen(true);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Stats */}
      {inspections.length > 0 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground border-t pt-4">
          <span>
            Showing {filteredInspections.length} of {inspections.length} inspections
          </span>
          <div className="flex gap-4">
            <span>{inspections.filter((i) => i.status === "DRAFT").length} draft</span>
            <span>{inspections.filter((i) => i.status === "SUBMITTED").length} awaiting tenant</span>
            <span>{inspections.filter((i) => i.status === "TENANT_SIGNED").length} awaiting landlord</span>
            <span>{inspections.filter((i) => i.status === "LOCKED").length} locked</span>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Inspection</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this inspection? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default InspectionsPage;
