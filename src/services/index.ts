/**
 * RentsNova Services
 *
 * All backend operations go through these service classes.
 * Each service handles both Supabase (production) and mock data (development).
 */

export { authService } from './auth.service';
export type { AuthUser, SignupData, LoginData, SignupRole } from './auth.service';

export { propertiesService } from './properties.service';
export type { CreatePropertyData, UpdatePropertyData } from './properties.service';

export { unitsService } from './units.service';
export type { CreateUnitData, UpdateUnitData } from './units.service';

export { agentsService } from './agents.service';
export type { CreateInvitationData, CreateAssignmentData, UpdateAssignmentData } from './agents.service';

export * from './landlord-agents.service';

export { storageService } from './storage.service';
export type { UploadResult } from './storage.service';

export { conversationsService } from './conversations.service';
export type { CreateConversationData, UpdateConversationData } from './conversations.service';

export { messagesService } from './messages.service';
export type { CreateMessageData } from './messages.service';

export * from './applications.service';
