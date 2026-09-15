export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
};

export type PaginatedMeta = {
  page: number;
  pageSize: number;
  total: number;
};

export const ROLE_CODES = ['admin', 'manager', 'staff', 'client'] as const;

export type RoleCode = (typeof ROLE_CODES)[number];

export function isRoleCode(value: string | null | undefined): value is RoleCode {
  return !!value && (ROLE_CODES as readonly string[]).includes(value);
}

/** Roles assignable via staff user admin UI (excludes portal `client`). */
export const STAFF_ASSIGNABLE_ROLE_CODES = [
  'admin',
  'manager',
  'staff',
] as const;

export type StaffAssignableRoleCode =
  (typeof STAFF_ASSIGNABLE_ROLE_CODES)[number];

export function isStaffAssignableRoleCode(
  value: string | null | undefined,
): value is StaffAssignableRoleCode {
  return (
    !!value &&
    (STAFF_ASSIGNABLE_ROLE_CODES as readonly string[]).includes(value)
  );
}

export const USER_STATUSES = ['active', 'inactive', 'invited'] as const;

export type UserStatus = (typeof USER_STATUSES)[number];

export function isUserStatus(
  value: string | null | undefined,
): value is UserStatus {
  return !!value && (USER_STATUSES as readonly string[]).includes(value);
}

/** Statuses accepted by `PATCH /users/:id/status` (access-003 / access-008). */
export const USER_STATUS_PATCH_VALUES = ['active', 'inactive'] as const;

export type UserStatusPatch = (typeof USER_STATUS_PATCH_VALUES)[number];

export function isUserStatusPatch(
  value: string | null | undefined,
): value is UserStatusPatch {
  return !!value && (USER_STATUS_PATCH_VALUES as readonly string[]).includes(value);
}

export type PermissionCode =
  | 'users:read'
  | 'users:write'
  | 'roles:read'
  | 'audit:read'
  | 'files:read'
  | 'files:write'
  | 'documents:read'
  | 'documents:write'
  | 'properties:read'
  | 'properties:write'
  | 'properties:delete'
  | 'properties:maintenance:write'
  | 'clients:read'
  | 'clients:write'
  | 'clients:contact:write'
  | 'clients:self:read'
  | 'clients:self:write'
  | 'services:read'
  | 'services:write'
  | 'service-requests:read'
  | 'service-requests:write'
  | 'service-requests:comment'
  | 'notifications:read'
  | 'workflows:read'
  | 'workflows:templates:write'
  | 'workflows:instances:write'
  | 'comments:read'
  | 'comments:write'
  | 'analytics:read'
  | 'analytics:reports'
  | 'executive:read'
  | 'executive:write';

export const LINKED_ENTITY_TYPES = [
  'Property',
  'Client',
  'Document',
  'WorkflowInstance',
  'ServiceRequest',
] as const;

export type LinkedEntityType = (typeof LINKED_ENTITY_TYPES)[number];

export function isLinkedEntityType(
  value: string,
): value is LinkedEntityType {
  return (LINKED_ENTITY_TYPES as readonly string[]).includes(value);
}

/** Document rows may link to these types only (data-model.md). */
export const DOCUMENT_LINK_ENTITY_TYPES = [
  'Property',
  'Client',
  'WorkflowInstance',
  'ServiceRequest',
] as const;

export type DocumentLinkEntityType =
  (typeof DOCUMENT_LINK_ENTITY_TYPES)[number];

export function isDocumentLinkEntityType(
  value: string,
): value is DocumentLinkEntityType {
  return (DOCUMENT_LINK_ENTITY_TYPES as readonly string[]).includes(value);
}

/** Suggested categories for DS-DOC-LIST (API still accepts free text). */
export const DOCUMENT_CATEGORIES = [
  'Legal',
  'Property',
  'Finance',
  'Compliance',
  'Client',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

/** WorkflowInstance may link to these types only (data-model.md). */
export const WORKFLOW_LINK_ENTITY_TYPES = [
  'Property',
  'Client',
  'Document',
  'ServiceRequest',
] as const;

export type WorkflowLinkEntityType =
  (typeof WORKFLOW_LINK_ENTITY_TYPES)[number];

export function isWorkflowLinkEntityType(
  value: string,
): value is WorkflowLinkEntityType {
  return (WORKFLOW_LINK_ENTITY_TYPES as readonly string[]).includes(value);
}

export const WORKFLOW_INSTANCE_STATUSES = [
  'InProgress',
  'Approved',
  'Rejected',
  'Cancelled',
] as const;

export type WorkflowInstanceStatus =
  (typeof WORKFLOW_INSTANCE_STATUSES)[number];

export function isWorkflowInstanceStatus(
  value: string | null | undefined,
): value is WorkflowInstanceStatus {
  return (
    !!value &&
    (WORKFLOW_INSTANCE_STATUSES as readonly string[]).includes(value)
  );
}

export const WORKFLOW_STAGE_ASSIGNEE_TYPES = ['role', 'user', 'client'] as const;

export type WorkflowStageAssigneeType =
  (typeof WORKFLOW_STAGE_ASSIGNEE_TYPES)[number];

export type WorkflowStageDef = {
  key: string;
  name: string;
  assigneeType: WorkflowStageAssigneeType;
  assigneeRole: RoleCode | null;
  assigneeUserId: string | null;
  dueInDays?: number | null;
  commentRequired?: boolean;
  escalateToRole?: string | null;
};

export type WorkflowTemplateDto = {
  id: string;
  name: string;
  stages: WorkflowStageDef[];
  createdAt: string;
  updatedAt: string;
};

export type WorkflowTransitionDto = {
  id: string;
  workflowInstanceId: string;
  fromStage: string | null;
  toStage: string;
  actorId: string;
  actorName: string;
  comment: string | null;
  action: 'start' | 'advance' | 'reject' | 'reassign' | 'cancel';
  createdAt: string;
};

export const SLA_STATES = ['onTrack', 'dueSoon', 'breached'] as const;

export type SlaState = (typeof SLA_STATES)[number];

export function isSlaState(value: string | null | undefined): value is SlaState {
  return !!value && (SLA_STATES as readonly string[]).includes(value);
}

export type WorkflowInstanceDto = {
  id: string;
  templateId: string;
  templateName: string;
  linkedEntityType: WorkflowLinkEntityType;
  linkedEntityId: string;
  currentStage: string;
  status: WorkflowInstanceStatus;
  stages: WorkflowStageDef[];
  progressPercent?: number;
  stageEnteredAt?: string | null;
  /** workflow-009 — read-side SLA state for the current stage. */
  slaState?: SlaState;
  currentStageDueAt?: string | null;
  currentStageName?: string | null;
  /** workflow-006 — current-stage assignee override (null = template default). */
  assigneeOverrideUserId?: string | null;
  assigneeOverrideRole?: RoleCode | null;
  createdAt: string;
  updatedAt: string;
  transitions?: WorkflowTransitionDto[];
};

export const NOTIFICATION_TYPES = [
  'workflow_stage_assignment',
  'workflow_stage_change',
  'service_request_comment',
  'sla_due_soon',
  'sla_breached',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type NotificationDto = {
  id: string;
  userId: string;
  type: NotificationType;
  message: string;
  isRead: boolean;
  linkedEntityType: LinkedEntityType | null;
  linkedEntityId: string | null;
  createdAt: string;
};

export type CommentDto = {
  id: string;
  linkedEntityType: LinkedEntityType;
  linkedEntityId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
};

export type PresenceViewerDto = {
  userId: string;
  displayName: string;
};

export type PropertyStatusCountDto = {
  status: PropertyStatus;
  count: number;
};

export type AnalyticsOverviewDto = {
  properties: {
    total: number;
    byStatus: PropertyStatusCountDto[];
  };
  clients: {
    total: number;
    active: number;
  };
  workflows: {
    open: number;
    total: number;
  };
  documents: {
    total: number;
  };
  generatedAt: string;
};

export type WorkflowCompletionRatePointDto = {
  date: string;
  started: number;
  completed: number;
  /** 0–1; 0 when started is 0 */
  rate: number;
};

export type WorkflowCompletionRateDto = {
  /** Present when preset window (30/90) was used */
  days?: 30 | 90;
  from: string;
  to: string;
  points: WorkflowCompletionRatePointDto[];
  summary: {
    started: number;
    completed: number;
    rate: number;
  };
  generatedAt: string;
};

export type PropertyOccupancyStatusCountDto = {
  status: PropertyStatus;
  count: number;
};

export type PropertyOccupancyAnalyticsDto = {
  from: string | null;
  to: string | null;
  totalRecords: number;
  startedInRange: number;
  endedInRange: number;
  byPropertyStatus: PropertyOccupancyStatusCountDto[];
  generatedAt: string;
};

export type AnalyticsDateRangeQuery = {
  from?: string;
  to?: string;
};

export type AnalyticsPropertyOccupancyExportQuery = AnalyticsDateRangeQuery & {
  propertyStatus?: PropertyStatus;
};

export type AnalyticsClientActivityExportQuery = AnalyticsDateRangeQuery & {
  logType?: ContactLogType;
};

export type ExecutiveSummaryDto = {
  properties: {
    total: number;
    occupied: number;
    underMaintenance: number;
  };
  clients: {
    total: number;
    active: number;
  };
  workflows: {
    open: number;
    total: number;
  };
  documents: {
    total: number;
  };
  flagged: {
    stalledWorkflows: number;
    overdueMaintenance: number;
    total: number;
  };
  generatedAt: string;
};

export const EXECUTIVE_FLAG_TYPES = [
  'stalled_workflow',
  'overdue_maintenance',
] as const;

export type ExecutiveFlagType = (typeof EXECUTIVE_FLAG_TYPES)[number];

export function isExecutiveFlagType(
  value: string,
): value is ExecutiveFlagType {
  return (EXECUTIVE_FLAG_TYPES as readonly string[]).includes(value);
}

export type ExecutiveFlagDto = {
  flagType: ExecutiveFlagType;
  linkedEntityType: LinkedEntityType;
  linkedEntityId: string;
  title: string;
  detail: string;
  daysInState: number;
  since: string;
};

export type ExecutiveNoteDto = {
  id: string;
  linkedEntityType: LinkedEntityType;
  linkedEntityId: string;
  authorId: string;
  authorName: string;
  note: string;
  createdAt: string;
};

export type CreateExecutiveNoteRequest = {
  linkedEntityType: LinkedEntityType;
  linkedEntityId: string;
  note: string;
};

export const ANALYTICS_EXPORT_REPORT_TYPES = [
  'property-occupancy',
  'client-activity',
] as const;

export type AnalyticsExportReportType =
  (typeof ANALYTICS_EXPORT_REPORT_TYPES)[number];

export function isAnalyticsExportReportType(
  value: string,
): value is AnalyticsExportReportType {
  return (ANALYTICS_EXPORT_REPORT_TYPES as readonly string[]).includes(value);
}

export const REPORT_SNAPSHOT_TYPES = [
  'overview',
  'workflow-completion',
  'property-occupancy',
  'property-occupancy-export',
  'client-activity-export',
] as const;

export type ReportSnapshotType = (typeof REPORT_SNAPSHOT_TYPES)[number];

export function isReportSnapshotType(
  value: string,
): value is ReportSnapshotType {
  return (REPORT_SNAPSHOT_TYPES as readonly string[]).includes(value);
}

export type ReportSnapshotDateRange = {
  from: string | null;
  to: string | null;
  days?: 30 | 90;
};

export type ReportSnapshotCsvPayload = {
  format: 'csv';
  filename: string;
  csv: string;
};

export type ReportSnapshotListItemDto = {
  id: string;
  reportType: ReportSnapshotType;
  generatedByUserId: string;
  generatedByName: string;
  dateRange: ReportSnapshotDateRange;
  createdAt: string;
};

export type ReportSnapshotDto = ReportSnapshotListItemDto & {
  dataJson: unknown;
};

export type CreateReportSnapshotRequest = {
  reportType: ReportSnapshotType;
  from?: string;
  to?: string;
  days?: 30 | 90;
  propertyStatus?: string;
  logType?: string;
};

export const SOCKET_NAMESPACE = '/realtime';

export const SOCKET_EVENTS = {
  commentNew: 'entity:comment:new',
  presenceJoin: 'presence:join',
  presenceLeave: 'presence:leave',
  presenceSync: 'presence:sync',
} as const;

export function entityRoomKey(
  entityType: LinkedEntityType,
  entityId: string,
): string {
  return `entity:${entityType}:${entityId}`;
}

export type DocumentVersionDto = {
  id: string;
  fileObjectId: string;
  fileUrl: string;
  versionNumber: number;
  uploadedBy: string;
  uploadedByName: string;
  sizeBytes: number;
  contentType: string;
  originalFilename: string;
  createdAt: string;
};

export type DocumentDto = {
  id: string;
  title: string;
  category: string;
  fileUrl: string;
  fileObjectId: string;
  version: number;
  tags?: string[];
  expiresAt?: string | null;
  alertDaysBefore?: number | null;
  linkedEntityType: DocumentLinkEntityType | null;
  linkedEntityId: string | null;
  uploadedBy: string;
  uploadedByName: string;
  createdAt: string;
  updatedAt: string;
  versions?: DocumentVersionDto[];
};


export const PROPERTY_STATUSES = [
  'Available',
  'Occupied',
  'Under Maintenance',
  'Decommissioned',
] as const;

export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export function isPropertyStatus(
  value: string | null | undefined,
): value is PropertyStatus {
  return !!value && (PROPERTY_STATUSES as readonly string[]).includes(value);
}

export const MAINTENANCE_STATUSES = [
  'Open',
  'In Progress',
  'Resolved',
] as const;

export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

export function isMaintenanceStatus(
  value: string | null | undefined,
): value is MaintenanceStatus {
  return !!value && (MAINTENANCE_STATUSES as readonly string[]).includes(value);
}

export const MAINTENANCE_PRIORITIES = ['Low', 'Medium', 'High'] as const;

export type MaintenancePriority = (typeof MAINTENANCE_PRIORITIES)[number];

export function isMaintenancePriority(
  value: string | null | undefined,
): value is MaintenancePriority {
  return (
    !!value && (MAINTENANCE_PRIORITIES as readonly string[]).includes(value)
  );
}

export type MaintenanceRequestDto = {
  id: string;
  propertyId: string;
  description: string;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  assignedTo: string | null;
  createdAt: string;
  resolvedAt: string | null;
  property?: {
    id: string;
    status: PropertyStatus;
    statusBeforeMaintenance: PropertyStatus | null;
  };
};

export type OccupancyRecordDto = {
  id: string;
  propertyId: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  startDate: string;
  endDate: string | null;
  notes: string | null;
  createdAt: string;
  property?: {
    id: string;
    status: PropertyStatus;
  };
};

export type PropertyDto = {
  id: string;
  name: string;
  address: string;
  type: string;
  size: number;
  status: PropertyStatus;
  statusBeforeMaintenance: PropertyStatus | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  maintenanceRequests?: MaintenanceRequestDto[];
  occupancyRecords?: OccupancyRecordDto[];
};

export type CreatePropertyRequest = {
  name: string;
  address: string;
  type: string;
  size: number;
  status?: PropertyStatus;
};

export type UpdatePropertyRequest = {
  name?: string;
  address?: string;
  type?: string;
  size?: number;
  status?: PropertyStatus;
};


export const CLIENT_TYPES = ['individual', 'organization'] as const;

export type ClientType = (typeof CLIENT_TYPES)[number];

export function isClientType(
  value: string | null | undefined,
): value is ClientType {
  return !!value && (CLIENT_TYPES as readonly string[]).includes(value);
}

export const CLIENT_STATUSES = ['Lead', 'Active', 'Inactive', 'Archived'] as const;

export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export function isClientStatus(
  value: string | null | undefined,
): value is ClientStatus {
  return !!value && (CLIENT_STATUSES as readonly string[]).includes(value);
}

export const CONTACT_LOG_TYPES = ['call', 'meeting', 'email'] as const;

export type ContactLogType = (typeof CONTACT_LOG_TYPES)[number];

export function isContactLogType(
  value: string | null | undefined,
): value is ContactLogType {
  return !!value && (CONTACT_LOG_TYPES as readonly string[]).includes(value);
}

export type ContactLogDto = {
  id: string;
  clientId: string;
  type: ContactLogType;
  notes: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
};

/** Occupancy row embedded on client detail (property-facing fields). */
export type ClientOccupancyDto = {
  id: string;
  propertyId: string;
  propertyName: string;
  propertyStatus: PropertyStatus;
  propertyAddress: string;
  startDate: string;
  endDate: string | null;
  notes: string | null;
  createdAt: string;
};

/** Staff CRM notes — omitted on portal self DTO (customer-005). */
export type ClientDto = {
  id: string;
  name: string;
  type: ClientType;
  email: string;
  phone: string | null;
  status: ClientStatus;
  address: string | null;
  city: string | null;
  country: string | null;
  companyName: string | null;
  jobTitle: string | null;
  notes?: string | null;
  website: string | null;
  assignedManagerUserId: string | null;
  createdAt: string;
  updatedAt: string;
  contactLogs?: ContactLogDto[];
  occupancyRecords?: ClientOccupancyDto[];
};

/** Portal self read/write shape — never includes staff `notes`. */
export type ClientSelfDto = Omit<ClientDto, 'notes'>;

export type CreateClientRequest = {
  name: string;
  type: ClientType;
  email: string;
  phone?: string | null;
  status?: ClientStatus;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  notes?: string | null;
  website?: string | null;
  assignedManagerUserId?: string | null;
};

export type UpdateClientRequest = {
  name?: string;
  type?: ClientType;
  email?: string;
  phone?: string | null;
  status?: ClientStatus;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  notes?: string | null;
  website?: string | null;
  assignedManagerUserId?: string | null;
};

/** Fields a portal client may PATCH on self (customer-005). */
export type UpdateClientSelfRequest = {
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  website?: string | null;
};

export type AuthUserDto = {
  id: string;
  email: string;
  name: string;
  displayName: string;
  phone: string | null;
  department: string | null;
  roleCode: RoleCode | null;
  clientId: string | null;
  status: UserStatus;
  permissions: PermissionCode[];
  isPlatformAdmin: boolean;
};

export type RoleDto = {
  id: string;
  code: RoleCode;
  name: string;
  permissions: PermissionCode[];
};

export type LoginActivityDto = {
  id: string;
  userId: string;
  success: boolean;
  ipAddress: string | null;
  createdAt: string;
};

export type AuditAction =
  | 'auth.login'
  | 'user.created'
  | 'user.updated'
  | 'user.invited'
  | 'user.invite_resent'
  | 'user.activated'
  | 'user.client_registered'
  | 'user.password_changed'
  | 'user.password_reset_requested'
  | 'user.password_reset'
  | 'file.uploaded'
  | 'file.deleted';

export type AuditEventDto = {
  id: string;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type StorageBackend = 'local' | 's3';

export type FileObjectDto = {
  id: string;
  uploadedByUserId: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  storageBackend: StorageBackend;
  checksumSha256: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type LoginResponseData = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUserDto;
};

export type CreateUserRequest = {
  email: string;
  password: string;
  name?: string;
  displayName?: string;
  phone?: string | null;
  department?: string | null;
  roleCode?: StaffAssignableRoleCode | null;
};

export type ClientRegisterRequest = {
  email: string;
  password: string;
  displayName: string;
  phone?: string | null;
  companyName?: string | null;
  type?: 'individual' | 'organization';
};

export type ClientRegisterResponse = {
  id: string;
  email: string;
  displayName: string;
  clientId: string;
  emailSent: boolean;
  activateUrl?: string;
};

export type UpdateUserRequest = {
  name?: string;
  displayName?: string;
  phone?: string | null;
  department?: string | null;
  password?: string;
};

export type UpdateUserRoleRequest = {
  roleCode: StaffAssignableRoleCode;
};

export type UpdateUserStatusRequest = {
  status: UserStatusPatch;
};

export type InviteUserRequest = {
  email: string;
  name?: string;
  displayName?: string;
  roleCode: StaffAssignableRoleCode;
  phone?: string | null;
  department?: string | null;
};

export type InviteUserResponse = {
  user: AuthUserDto;
  activationUrl: string;
  expiresAt: string;
  emailSent: boolean;
};

export type ActivatePreviewDto = {
  name: string;
  email: string;
  roleCode: RoleCode | null;
  expiresAt: string;
};

export type ActivateRequest = {
  token: string;
  password: string;
};

export type ForgotPasswordRequest = {
  email: string;
};

export type ForgotPasswordResponse = {
  ok: true;
  emailSent: boolean;
  /** Present only when a token was created and email was not sent (no-SMTP fallback). */
  resetUrl?: string;
};

export type ResetPasswordPreviewDto = {
  email: string;
  expiresAt: string;
};

export type ResetPasswordRequest = {
  token: string;
  password: string;
};

export type UpdateMeRequest = {
  name?: string;
  displayName?: string;
  phone?: string | null;
  department?: string | null;
};

export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
};

function appendQuery(
  path: string,
  params: Record<string, string | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, value);
    }
  }
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

export const API_PATHS = {
  authLogin: '/api/v1/auth/login',
  authMe: '/api/v1/auth/me',
  authClientRegister: '/api/v1/auth/client/register',
  authActivate: '/api/v1/auth/activate',
  authActivatePreview: (token: string) =>
    `/api/v1/auth/activate?token=${encodeURIComponent(token)}`,
  authForgotPassword: '/api/v1/auth/forgot-password',
  authResetPassword: '/api/v1/auth/reset-password',
  authResetPasswordPreview: (token: string) =>
    `/api/v1/auth/reset-password?token=${encodeURIComponent(token)}`,
  users: '/api/v1/users',
  usersInvite: '/api/v1/users/invite',
  usersMe: '/api/v1/users/me',
  userPassword: '/api/v1/users/me/password',
  user: (id: string) => `/api/v1/users/${id}`,
  userRole: (id: string) => `/api/v1/users/${id}/role`,
  userStatus: (id: string) => `/api/v1/users/${id}/status`,
  userResendInvite: (id: string) => `/api/v1/users/${id}/resend-invite`,
  userLoginActivity: (id: string, page = 1, pageSize = 20) =>
    `/api/v1/users/${id}/login-activity?page=${page}&pageSize=${pageSize}`,
  roles: '/api/v1/roles',
  auditEvents: '/api/v1/audit-events',
  files: '/api/v1/files',
  file: (id: string) => `/api/v1/files/${id}`,
  fileContent: (id: string) => `/api/v1/files/${id}/content`,
  documents: '/api/v1/documents',
  document: (id: string) => `/api/v1/documents/${id}`,
  documentVersions: (id: string) => `/api/v1/documents/${id}/versions`,
  documentDownload: (id: string, versionNumber?: number) =>
    versionNumber === undefined
      ? `/api/v1/documents/${id}/download`
      : `/api/v1/documents/${id}/download?versionNumber=${versionNumber}`,
  properties: '/api/v1/properties',
  property: (id: string) => `/api/v1/properties/${id}`,
  propertyMaintenance: (id: string) => `/api/v1/properties/${id}/maintenance`,
  maintenance: (id: string) => `/api/v1/maintenance/${id}`,
  propertyOccupancy: (id: string) => `/api/v1/properties/${id}/occupancy`,
  occupancy: (id: string) => `/api/v1/occupancy/${id}`,
  clients: '/api/v1/clients',
  client: (id: string) => `/api/v1/clients/${id}`,
  clientContactLog: (id: string) => `/api/v1/clients/${id}/contact-log`,
  notifications: '/api/v1/notifications',
  notificationRead: (id: string) => `/api/v1/notifications/${id}/read`,
  workflowTemplates: '/api/v1/workflows/templates',
  workflowTemplate: (id: string) => `/api/v1/workflows/templates/${id}`,
  workflowInstances: '/api/v1/workflows/instances',
  workflowInstance: (id: string) => `/api/v1/workflows/instances/${id}`,
  workflowInstanceAdvance: (id: string) =>
    `/api/v1/workflows/instances/${id}/advance`,
  workflowInstanceReject: (id: string) =>
    `/api/v1/workflows/instances/${id}/reject`,
  comments: '/api/v1/comments',
  commentsForEntity: (entityType: LinkedEntityType, entityId: string) =>
    `/api/v1/comments?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`,
  analyticsOverview: '/api/v1/analytics/overview',
  analyticsWorkflowCompletionRate: (
    opts: { days?: 30 | 90; from?: string; to?: string } = {},
  ) =>
    appendQuery('/api/v1/analytics/workflows/completion-rate', {
      days: opts.from && opts.to ? undefined : String(opts.days ?? 30),
      from: opts.from,
      to: opts.to,
    }),
  analyticsPropertyOccupancy: (opts: AnalyticsDateRangeQuery = {}) =>
    appendQuery('/api/v1/analytics/properties/occupancy', {
      from: opts.from,
      to: opts.to,
    }),
  analyticsExport: (
    reportType: AnalyticsExportReportType,
    opts:
      | AnalyticsPropertyOccupancyExportQuery
      | AnalyticsClientActivityExportQuery = {},
  ) =>
    appendQuery(`/api/v1/analytics/export/${reportType}`, {
      from: opts.from,
      to: opts.to,
      propertyStatus:
        'propertyStatus' in opts ? opts.propertyStatus : undefined,
      logType: 'logType' in opts ? opts.logType : undefined,
    }),
  analyticsSnapshots: (opts: { page?: number; pageSize?: number; reportType?: string } = {}) =>
    appendQuery('/api/v1/analytics/snapshots', {
      page: opts.page !== undefined ? String(opts.page) : undefined,
      pageSize: opts.pageSize !== undefined ? String(opts.pageSize) : undefined,
      reportType: opts.reportType,
    }),
  analyticsSnapshot: (id: string) => `/api/v1/analytics/snapshots/${id}`,
  analyticsSnapshotDownload: (id: string) =>
    `/api/v1/analytics/snapshots/${id}/download`,
  executiveSummary: '/api/v1/executive/summary',
  executiveFlags: '/api/v1/executive/flags',
  executiveNotes: '/api/v1/executive/notes',
  executiveNotesForEntity: (entityType: LinkedEntityType, entityId: string) =>
    `/api/v1/executive/notes?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`,
  services: '/api/v1/services',
  service: (id: string) => `/api/v1/services/${id}`,
  serviceRequests: '/api/v1/service-requests',
  serviceRequest: (id: string) => `/api/v1/service-requests/${id}`,
  serviceRequestComments: (id: string) =>
    `/api/v1/service-requests/${id}/comments`,
  workflowInstanceReassign: (id: string) =>
    `/api/v1/workflows/instances/${id}/reassign`,
  workflowInstanceCancel: (id: string) =>
    `/api/v1/workflows/instances/${id}/cancel`,
} as const;

/** Max upload size for documents/files (10 MiB). */
export const FILE_MAX_BYTES = 10 * 1024 * 1024;

// --- Module 9 — Service Catalog & Requests ---

export const SERVICE_STATUSES = ['Draft', 'Published', 'Retired'] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];
export function isServiceStatus(v: string | null | undefined): v is ServiceStatus {
  return !!v && (SERVICE_STATUSES as readonly string[]).includes(v);
}

export const SERVICE_CATEGORIES = [
  'Software Development',
  'Cloud & DevOps',
  'AI Solutions',
  'Cybersecurity',
  'IT Consulting',
  'Other',
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];
export function isServiceCategory(v: string | null | undefined): v is ServiceCategory {
  return !!v && (SERVICE_CATEGORIES as readonly string[]).includes(v);
}

export type ServiceDto = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  status: ServiceStatus;
  defaultWorkflowTemplateId: string | null;
  estimatedDurationDays: number | null;
  createdAt: string;
  updatedAt: string;
};

export const SERVICE_REQUEST_STATUSES = [
  'Submitted',
  'InReview',
  'InDelivery',
  'Completed',
  'Cancelled',
] as const;
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];
export function isServiceRequestStatus(v: string | null | undefined): v is ServiceRequestStatus {
  return !!v && (SERVICE_REQUEST_STATUSES as readonly string[]).includes(v);
}

export type ServiceRequestDto = {
  id: string;
  serviceId: string;
  serviceName: string;
  clientId: string;
  clientName: string;
  title: string;
  description: string | null;
  budgetNote: string | null;
  expectedTimelineNote: string | null;
  status: ServiceRequestStatus;
  assignedStaffUserId: string | null;
  assignedStaffName: string | null;
  workflowInstanceId: string | null;
  /** workflow-007 — delivery progress (0–100). */
  progressPercent: number;
  /** workflow-007 — current / next stage (null when no workflow). */
  currentStage: string | null;
  currentStageName: string | null;
  nextStageName: string | null;
  /** workflow-009 — read-side SLA state for the current stage. */
  slaState: SlaState;
  createdAt: string;
  updatedAt: string;
};

export type RequestCommentDto = {
  id: string;
  serviceRequestId: string;
  authorUserId: string;
  authorName: string;
  body: string;
  createdAt: string;
};
