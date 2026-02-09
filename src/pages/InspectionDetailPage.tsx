import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ClipboardCheck,
  ArrowLeft,
  Building2,
  Home,
  User,
  Calendar,
  Video,
  Camera,
  Plus,
  Trash2,
  Send,
  Lock,
  FileText,
  AlertTriangle,
  Check,
  X,
  Edit2,
  Save,
  Download,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/context/AuthContext";
import { VideoRecorder } from "@/components/inspections/VideoRecorder";
import { SignaturePad } from "@/components/SignaturePad";
import {
  getInspectionById,
  updateInspection,
  submitInspection,
  lockInspection,
  tenantSignAndSubmit,
  landlordSignAndLock,
  addRoom,
  updateRoom,
  deleteRoom,
  uploadMedia,
  deleteMedia,
  getMediaUrl,
  addFinding,
  updateFinding,
  deleteFinding,
  addSignature,
  type Inspection,
  type InspectionRoom,
  type InspectionMedia,
  type InspectionFinding,
  type FindingSeverity,
  INSPECTION_LIMITS,
} from "@/services/inspections.service";

export function InspectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // UI State
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [showVideoRecorder, setShowVideoRecorder] = useState(false);
  const [showAddFinding, setShowAddFinding] = useState(false);
  const [showTenantSignDialog, setShowTenantSignDialog] = useState(false);
  const [showLandlordSignDialog, setShowLandlordSignDialog] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);

  // Form state
  const [editingNotes, setEditingNotes] = useState(false);
  const [notes, setNotes] = useState("");
  const [newRoomName, setNewRoomName] = useState("");
  const [findingForm, setFindingForm] = useState({
    room_id: "general",
    category: "",
    severity: "medium" as FindingSeverity,
    description: "",
    estimated_cost: "",
  });

  // Status helpers
  const isLocked = inspection?.status === "LOCKED";
  const isSubmitted = inspection?.status === "SUBMITTED";
  const isTenantSigned = inspection?.status === "TENANT_SIGNED";
  const isDraft = inspection?.status === "DRAFT";

  // Role helpers
  const isTenant = user?.role === "tenant";
  const isLandlord = user?.role === "landlord";
  const isAgent = user?.role === "agent";

  // Permission helpers - Updated workflow
  const canEdit = isDraft && !isTenant; // Only landlord/agent can edit during DRAFT
  const canSubmitToTenant = isDraft && !isTenant && inspection?.tenant_id; // Landlord submits to tenant
  const canTenantSign = isSubmitted && isTenant; // Tenant can sign when SUBMITTED
  const canLandlordSignAndLock = isTenantSigned && isLandlord; // Landlord signs and locks after tenant

  const loadInspection = useCallback(async () => {
    if (!id) return;

    try {
      setIsLoading(true);
      const data = await getInspectionById(id);
      setInspection(data);
      setNotes(data?.notes || "");
    } catch (err) {
      console.error("Error loading inspection:", err);
      setError("Failed to load inspection");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadInspection();
  }, [loadInspection]);

  const handleSaveNotes = async () => {
    if (!inspection) return;
    setIsSaving(true);
    try {
      await updateInspection(inspection.id, { notes });
      setEditingNotes(false);
    } catch (err) {
      console.error("Error saving notes:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddRoom = async () => {
    if (!inspection || !newRoomName.trim()) return;
    try {
      await addRoom(inspection.id, newRoomName.trim());
      setNewRoomName("");
      loadInspection();
    } catch (err) {
      console.error("Error adding room:", err);
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      await deleteRoom(roomId);
      loadInspection();
    } catch (err) {
      console.error("Error deleting room:", err);
    }
  };

  const handleVideoRecorded = async (file: File, durationSeconds: number) => {
    if (!inspection) return;
    try {
      await uploadMedia(inspection.id, selectedRoomId, file, "video", durationSeconds);
      setShowVideoRecorder(false);
      loadInspection();
    } catch (err) {
      console.error("Error uploading video:", err);
      setError(err instanceof Error ? err.message : "Failed to upload video");
    }
  };

  const handleDeleteMedia = async (media: InspectionMedia) => {
    try {
      await deleteMedia(media.id, media.storage_path);
      loadInspection();
    } catch (err) {
      console.error("Error deleting media:", err);
    }
  };

  const handleAddFinding = async () => {
    if (!inspection || !findingForm.description.trim()) return;
    try {
      const actualRoomId = findingForm.room_id && findingForm.room_id !== "general" ? findingForm.room_id : undefined;
      await addFinding({
        inspection_id: inspection.id,
        room_id: actualRoomId,
        category: findingForm.category || undefined,
        severity: findingForm.severity,
        description: findingForm.description,
        estimated_cost: findingForm.estimated_cost ? Number.parseFloat(findingForm.estimated_cost) : undefined,
      });
      setFindingForm({
        room_id: "general",
        category: "",
        severity: "medium",
        description: "",
        estimated_cost: "",
      });
      setShowAddFinding(false);
      loadInspection();
    } catch (err) {
      console.error("Error adding finding:", err);
    }
  };

  const handleDeleteFinding = async (findingId: string) => {
    try {
      await deleteFinding(findingId);
      loadInspection();
    } catch (err) {
      console.error("Error deleting finding:", err);
    }
  };

  // Submit inspection to tenant (DRAFT -> SUBMITTED)
  const handleSubmitToTenant = async () => {
    if (!inspection) return;
    try {
      await submitInspection(inspection.id);
      setShowSubmitDialog(false);
      loadInspection();
    } catch (err) {
      console.error("Error submitting inspection:", err);
    }
  };

  // Tenant signs and submits back (SUBMITTED -> TENANT_SIGNED)
  const handleTenantSign = async (signatureData: string) => {
    if (!inspection) return;
    try {
      await tenantSignAndSubmit(inspection.id, signatureData);
      setShowTenantSignDialog(false);
      loadInspection();
    } catch (err) {
      console.error("Error in tenant sign:", err);
    }
  };

  // Landlord signs and locks (TENANT_SIGNED -> LOCKED)
  const handleLandlordSignAndLock = async (signatureData: string) => {
    if (!inspection) return;
    try {
      await landlordSignAndLock(inspection.id, signatureData);
      setShowLandlordSignDialog(false);
      loadInspection();
    } catch (err) {
      console.error("Error in landlord sign and lock:", err);
    }
  };

  const getStatusBadge = () => {
    if (!inspection) return null;
    switch (inspection.status) {
      case "DRAFT":
        return <Badge variant="secondary">Draft</Badge>;
      case "SUBMITTED":
        return <Badge className="bg-blue-500">Awaiting Tenant Review</Badge>;
      case "TENANT_SIGNED":
        return <Badge className="bg-orange-500">Awaiting Landlord Signature</Badge>;
      case "LOCKED":
        return <Badge className="bg-green-600">Locked</Badge>;
    }
  };

  const getTypeBadge = () => {
    if (!inspection) return null;
    return inspection.type === "CHECK_IN" ? (
      <Badge className="bg-emerald-500">Check-In</Badge>
    ) : (
      <Badge className="bg-orange-500">Check-Out</Badge>
    );
  };

  const getTotalMediaSize = () => {
    return inspection?.media?.reduce((sum, m) => sum + (m.size_bytes || 0), 0) || 0;
  };

  const getMediaCount = () => {
    return inspection?.media?.filter((m) => m.media_type === "video").length || 0;
  };

  const hasTenantSigned = () => {
    if (!inspection) return false;
    return inspection.signatures?.some((s) => s.role === "tenant");
  };

  const hasLandlordSigned = () => {
    if (!inspection) return false;
    return inspection.signatures?.some((s) => s.role === "landlord");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error || !inspection) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <p className="text-destructive mb-4">{error || "Inspection not found"}</p>
        <Button onClick={() => navigate("/inspections")}>Back to Inspections</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/inspections")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ClipboardCheck className="h-6 w-6" />
              Inspection
            </h1>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Building2 className="h-4 w-4" />
              {inspection.property?.name} - {inspection.unit?.label}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {getTypeBadge()}
          {getStatusBadge()}
        </div>
      </div>

      {/* Workflow Status Banners */}
      {isLocked && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="flex items-center gap-3 py-4">
            <Lock className="h-5 w-5 text-green-600" />
            <div>
              <p className="font-medium text-green-800">This inspection is locked</p>
              <p className="text-sm text-green-700">
                Locked on {new Date(inspection.locked_at!).toLocaleDateString()}. Both parties have signed.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {isSubmitted && isTenant && (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="flex items-center gap-3 py-4">
            <Clock className="h-5 w-5 text-blue-600" />
            <div>
              <p className="font-medium text-blue-800">Please review and sign this inspection</p>
              <p className="text-sm text-blue-700">
                The landlord has submitted this inspection for your review. Please review all videos and findings, then sign to confirm the unit condition.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {isSubmitted && !isTenant && (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="flex items-center gap-3 py-4">
            <Send className="h-5 w-5 text-blue-600" />
            <div>
              <p className="font-medium text-blue-800">Awaiting tenant review</p>
              <p className="text-sm text-blue-700">
                This inspection has been sent to {inspection.tenant?.full_name || "the tenant"} for review and signature.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {isTenantSigned && isLandlord && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="flex items-center gap-3 py-4">
            <CheckCircle2 className="h-5 w-5 text-orange-600" />
            <div>
              <p className="font-medium text-orange-800">Tenant has signed - Please sign and lock</p>
              <p className="text-sm text-orange-700">
                The tenant has reviewed and signed this inspection. Please add your signature to lock and finalize it.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {isTenantSigned && isTenant && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="flex items-center gap-3 py-4">
            <Clock className="h-5 w-5 text-orange-600" />
            <div>
              <p className="font-medium text-orange-800">Awaiting landlord signature</p>
              <p className="text-sm text-orange-700">
                You have signed this inspection. Waiting for the landlord to sign and lock it.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Info Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Created
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">
              {new Date(inspection.created_at).toLocaleDateString()}
            </p>
          </CardContent>
        </Card>

        {inspection.tenant ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <User className="h-4 w-4" />
                Tenant
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg font-semibold">
                {inspection.tenant.full_name || inspection.tenant.email}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-yellow-200 bg-yellow-50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2 text-yellow-800">
                <AlertTriangle className="h-4 w-4" />
                No Tenant Assigned
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-yellow-700">
                Link to a lease to assign a tenant
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Video className="h-4 w-4" />
              Media
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">
              {getMediaCount()} / {INSPECTION_LIMITS.MAX_VIDEOS_PER_INSPECTION} videos
            </p>
            <p className="text-xs text-muted-foreground">
              {(getTotalMediaSize() / 1024 / 1024).toFixed(1)} MB used
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Notes */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Notes
            </CardTitle>
            {canEdit && !editingNotes && (
              <Button variant="ghost" size="sm" onClick={() => setEditingNotes(true)}>
                <Edit2 className="h-4 w-4 mr-1" />
                Edit
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {editingNotes ? (
            <div className="space-y-3">
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add inspection notes..."
                rows={4}
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSaveNotes} disabled={isSaving}>
                  <Save className="h-4 w-4 mr-1" />
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setNotes(inspection.notes || "");
                    setEditingNotes(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">
              {inspection.notes || "No notes added yet."}
            </p>
          )}
        </CardContent>
      </Card>

      {/* All Media - Easy to View & Download */}
      {inspection.media && inspection.media.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Video className="h-5 w-5" />
              All Videos ({inspection.media.length})
            </CardTitle>
            <CardDescription>
              View and download all recorded inspection videos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {inspection.media.map((media) => (
                <Card key={media.id} className="overflow-hidden">
                  <div className="aspect-video bg-muted relative">
                    <video
                      src={getMediaUrl(media.storage_path)}
                      className="w-full h-full object-cover"
                      controls
                      preload="metadata"
                    />
                  </div>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">
                        {media.duration_seconds ? `${media.duration_seconds}s` : "Video"} •{" "}
                        {(media.size_bytes / 1024 / 1024).toFixed(1)} MB
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                      >
                        <a
                          href={getMediaUrl(media.storage_path)}
                          download={media.file_name || `inspection-video-${media.id}.webm`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Download
                        </a>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rooms & Media */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Home className="h-5 w-5" />
              Rooms & Media
            </CardTitle>
            {canEdit && (
              <Button
                size="sm"
                onClick={() => {
                  setSelectedRoomId(null);
                  setShowVideoRecorder(true);
                }}
              >
                <Video className="h-4 w-4 mr-1" />
                Record Video
              </Button>
            )}
          </div>
          <CardDescription>
            Record or upload videos for each room to document condition
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Add Room */}
          {canEdit && (
            <div className="flex gap-2">
              <Input
                placeholder="Add new room..."
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddRoom()}
              />
              <Button onClick={handleAddRoom} disabled={!newRoomName.trim()}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Rooms List */}
          <Accordion type="multiple" className="w-full">
            {inspection.rooms?.map((room) => (
              <AccordionItem key={room.id} value={room.id}>
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3">
                    <Home className="h-4 w-4" />
                    <span>{room.room_name}</span>
                    <Badge variant="outline" className="ml-2">
                      {room.media?.length || 0} videos
                    </Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-4 pt-4">
                  {/* Room Notes */}
                  <div className="text-sm text-muted-foreground">
                    {room.notes || "No notes for this room."}
                  </div>

                  {/* Room Media */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {room.media?.map((media) => (
                      <Card key={media.id} className="overflow-hidden">
                        <div className="aspect-video bg-muted relative">
                          <video
                            src={getMediaUrl(media.storage_path)}
                            className="w-full h-full object-cover"
                            controls
                            preload="metadata"
                          />
                          {canEdit && (
                            <Button
                              variant="destructive"
                              size="icon"
                              className="absolute top-2 right-2 h-8 w-8"
                              onClick={() => handleDeleteMedia(media)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs text-muted-foreground">
                              {media.duration_seconds ? `${media.duration_seconds}s` : "Video"} •{" "}
                              {(media.size_bytes / 1024 / 1024).toFixed(1)} MB
                            </p>
                            <Button
                              variant="ghost"
                              size="sm"
                              asChild
                            >
                              <a
                                href={getMediaUrl(media.storage_path)}
                                download={media.file_name || `video-${media.id}.webm`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Download className="h-4 w-4" />
                              </a>
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Add Video to Room */}
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedRoomId(room.id);
                        setShowVideoRecorder(true);
                      }}
                    >
                      <Video className="h-4 w-4 mr-1" />
                      Add Video to {room.room_name}
                    </Button>
                  )}

                  {/* Delete Room */}
                  {canEdit && (room.media?.length || 0) === 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => handleDeleteRoom(room.id)}
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Delete Room
                    </Button>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>

      {/* Findings */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Findings
            </CardTitle>
            {canEdit && (isLandlord || isAgent) && (
              <Button size="sm" onClick={() => setShowAddFinding(true)}>
                <Plus className="h-4 w-4 mr-1" />
                Add Finding
              </Button>
            )}
          </div>
          <CardDescription>
            Document any issues, damages, or items that need attention
          </CardDescription>
        </CardHeader>
        <CardContent>
          {inspection.findings?.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              No findings recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {inspection.findings?.map((finding) => (
                <div
                  key={finding.id}
                  className="flex items-start justify-between p-3 border rounded-lg"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          finding.severity === "critical"
                            ? "destructive"
                            : finding.severity === "high"
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {finding.severity}
                      </Badge>
                      {finding.category && (
                        <Badge variant="outline">{finding.category}</Badge>
                      )}
                    </div>
                    <p className="text-sm">{finding.description}</p>
                    {finding.estimated_cost && (
                      <p className="text-sm text-muted-foreground">
                        Estimated cost: {finding.estimated_cost.toLocaleString()} XAF
                      </p>
                    )}
                  </div>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => handleDeleteFinding(finding.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Signatures */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Signatures
          </CardTitle>
          <CardDescription>
            {isLocked
              ? "Both parties have signed this inspection"
              : "Required signatures from tenant and landlord"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Tenant Signature Status */}
          <div className={`flex items-center gap-3 p-3 border rounded-lg ${hasTenantSigned() ? 'bg-green-50 border-green-200' : 'bg-gray-50'}`}>
            {hasTenantSigned() ? (
              <Check className="h-5 w-5 text-green-600" />
            ) : (
              <Clock className="h-5 w-5 text-gray-400" />
            )}
            <div>
              <p className="font-medium">Tenant</p>
              <p className="text-sm text-muted-foreground">
                {hasTenantSigned()
                  ? `Signed on ${new Date(inspection.signatures?.find((s) => s.role === "tenant")?.signed_at || "").toLocaleDateString()}`
                  : isSubmitted
                  ? "Awaiting signature"
                  : "Not yet submitted"}
              </p>
            </div>
          </div>

          {/* Landlord Signature Status */}
          <div className={`flex items-center gap-3 p-3 border rounded-lg ${hasLandlordSigned() ? 'bg-green-50 border-green-200' : 'bg-gray-50'}`}>
            {hasLandlordSigned() ? (
              <Check className="h-5 w-5 text-green-600" />
            ) : (
              <Clock className="h-5 w-5 text-gray-400" />
            )}
            <div>
              <p className="font-medium">Landlord</p>
              <p className="text-sm text-muted-foreground">
                {hasLandlordSigned()
                  ? `Signed on ${new Date(inspection.signatures?.find((s) => s.role === "landlord")?.signed_at || "").toLocaleDateString()}`
                  : isTenantSigned
                  ? "Awaiting signature"
                  : "Signs after tenant"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        {/* Landlord: Submit to Tenant (DRAFT -> SUBMITTED) */}
        {canSubmitToTenant && (
          <Button onClick={() => setShowSubmitDialog(true)}>
            <Send className="h-4 w-4 mr-2" />
            Submit to Tenant
          </Button>
        )}

        {/* Tenant: Sign and Submit (SUBMITTED -> TENANT_SIGNED) */}
        {canTenantSign && (
          <Button onClick={() => setShowTenantSignDialog(true)} className="bg-blue-600 hover:bg-blue-700">
            <FileText className="h-4 w-4 mr-2" />
            Review & Sign
          </Button>
        )}

        {/* Landlord: Sign and Lock (TENANT_SIGNED -> LOCKED) */}
        {canLandlordSignAndLock && (
          <Button onClick={() => setShowLandlordSignDialog(true)} className="bg-green-600 hover:bg-green-700">
            <Lock className="h-4 w-4 mr-2" />
            Sign & Lock
          </Button>
        )}

        {/* Export PDF (when locked) */}
        {isLocked && (
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export PDF
          </Button>
        )}
      </div>

      {/* Video Recorder Dialog */}
      <Dialog open={showVideoRecorder} onOpenChange={setShowVideoRecorder}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Record or Upload Video</DialogTitle>
            <DialogDescription>
              {selectedRoomId
                ? `Recording for: ${inspection.rooms?.find((r) => r.id === selectedRoomId)?.room_name}`
                : "General inspection video"}
            </DialogDescription>
          </DialogHeader>
          <VideoRecorder
            onVideoRecorded={handleVideoRecorded}
            onUpload={handleVideoRecorded}
            disabled={getMediaCount() >= INSPECTION_LIMITS.MAX_VIDEOS_PER_INSPECTION}
          />
        </DialogContent>
      </Dialog>

      {/* Add Finding Dialog */}
      <Dialog open={showAddFinding} onOpenChange={setShowAddFinding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Finding</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Room (Optional)</Label>
              <Select
                value={findingForm.room_id}
                onValueChange={(v) => setFindingForm({ ...findingForm, room_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select room" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General</SelectItem>
                  {inspection.rooms?.filter(room => room.id).map((room) => (
                    <SelectItem key={room.id} value={room.id}>
                      {room.room_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Severity</Label>
              <Select
                value={findingForm.severity}
                onValueChange={(v) =>
                  setFindingForm({ ...findingForm, severity: v as FindingSeverity })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Input
                placeholder="e.g., damage, wear, cleaning"
                value={findingForm.category}
                onChange={(e) => setFindingForm({ ...findingForm, category: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                placeholder="Describe the issue..."
                value={findingForm.description}
                onChange={(e) => setFindingForm({ ...findingForm, description: e.target.value })}
                rows={3}
              />
            </div>
            {isLandlord && (
              <div className="space-y-2">
                <Label>Estimated Cost (XAF)</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={findingForm.estimated_cost}
                  onChange={(e) => setFindingForm({ ...findingForm, estimated_cost: e.target.value })}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddFinding(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddFinding} disabled={!findingForm.description.trim()}>
              Add Finding
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Submit to Tenant Dialog */}
      <Dialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Inspection to Tenant</DialogTitle>
            <DialogDescription>
              Once submitted, the tenant will be able to review all videos and findings, then sign to confirm the unit condition.
            </DialogDescription>
          </DialogHeader>

          {/* Warning if no tenant assigned */}
          {!inspection?.tenant_id && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 my-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-yellow-800">No tenant assigned</p>
                  <p className="text-sm text-yellow-700 mt-1">
                    This inspection has no tenant assigned. Please link this inspection to a lease with a tenant first.
                  </p>
                </div>
              </div>
            </div>
          )}

          {inspection?.tenant_id && inspection?.tenant && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 my-4">
              <div className="flex items-center gap-3">
                <User className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-sm text-green-700">
                    This inspection will be sent to: <span className="font-medium">{inspection.tenant.full_name}</span>
                  </p>
                  <p className="text-xs text-green-600">{inspection.tenant.email}</p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSubmitDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmitToTenant} disabled={!inspection?.tenant_id}>
              <Send className="h-4 w-4 mr-2" />
              Submit to Tenant
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tenant Sign Dialog */}
      <Dialog open={showTenantSignDialog} onOpenChange={setShowTenantSignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign Inspection</DialogTitle>
            <DialogDescription>
              By signing, you confirm that this inspection accurately reflects the condition of the unit at the time of inspection.
            </DialogDescription>
          </DialogHeader>
          <SignaturePad onSave={handleTenantSign} />
        </DialogContent>
      </Dialog>

      {/* Landlord Sign and Lock Dialog */}
      <Dialog open={showLandlordSignDialog} onOpenChange={setShowLandlordSignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign and Lock Inspection</DialogTitle>
            <DialogDescription>
              By signing, you confirm this inspection and lock it. No further changes will be possible.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 my-2">
            <p className="text-sm text-amber-800">
              <AlertTriangle className="h-4 w-4 inline mr-1" />
              This action cannot be undone. The inspection will be permanently locked.
            </p>
          </div>
          <SignaturePad onSave={handleLandlordSignAndLock} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default InspectionDetailPage;
