import { Building2, User, CheckCircle, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Conversation } from "../types";

interface ConversationHeaderProps {
  conversation: Conversation;
  currentUserId: string;
  onTourToggle?: (completed: boolean) => void;
  isUpdating?: boolean;
}

export function ConversationHeader({
  conversation,
  currentUserId,
  onTourToggle,
  isUpdating = false,
}: ConversationHeaderProps) {
  const isLandlord = conversation.landlordId === currentUserId;
  const otherPartyName = isLandlord ? conversation.tenantName : conversation.landlordName;
  const otherPartyRole = isLandlord ? "Tenant" : "Landlord";

  return (
    <div className="border-b p-4">
      <div className="flex items-center justify-between">
        {/* Left: User info */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="font-medium">{otherPartyName}</h3>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{otherPartyRole}</span>
              <span>•</span>
              <div className="flex items-center gap-1">
                <Building2 className="h-3 w-3" />
                <span>{conversation.propertyName}</span>
              </div>
              <span>•</span>
              <span>{conversation.unitLabel}</span>
            </div>
          </div>
        </div>

        {/* Right: Tour status (landlord only) */}
        {isLandlord && onTourToggle && (
          <div className="flex items-center gap-2">
            <Button
              variant={conversation.tourCompleted ? "default" : "outline"}
              size="sm"
              onClick={() => onTourToggle(!conversation.tourCompleted)}
              disabled={isUpdating}
              className="gap-2"
            >
              {conversation.tourCompleted ? (
                <>
                  <CheckCircle className="h-4 w-4" />
                  Tour Completed
                </>
              ) : (
                <>
                  <Circle className="h-4 w-4" />
                  Mark Tour Complete
                </>
              )}
            </Button>
          </div>
        )}

        {/* Tenant view: Show apply button if tour completed */}
        {!isLandlord && conversation.tourCompleted && (
          <div className="flex items-center gap-2">
            <Badge variant="success" className="bg-green-100 text-green-800">
              <CheckCircle className="h-3 w-3 mr-1" />
              Tour Completed
            </Badge>
            {conversation.applyEnabled && (
              <Button size="sm">
                Apply Now
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
