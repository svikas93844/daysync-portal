export type UserRole = 'editor' | 'viewer';

export type FileType = 'pptx' | 'pdf' | 'doc' | 'slides' | 'sheet' | 'other';

export type LinkType = 'related_topic' | 'external' | 'docs' | 'repo';

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
  role: UserRole;
  totpEnabled: boolean;
}

export interface AuthStatusResponse {
  stage: 'unauthenticated' | 'totp_pending' | 'authenticated';
  user?: AuthUser;
  gmailOtpTarget?: string;
  enrollment?: {
    required: boolean;
    otpauthUri: string;
    secret: string;
    issuer: string;
    accountName: string;
  };
}

export interface PresentationLink {
  id?: number;
  label: string;
  url: string;
  linkType: LinkType;
  relatedDate?: string | null;
  sortOrder?: number;
}

export interface Presentation {
  id: number;
  presentationDate: string; // YYYY-MM-DD
  title: string;
  topicSummary: string;
  speakerNotes: string;
  driveUrl: string;
  driveEmbedUrl: string;
  driveFileId: string;
  fileType: FileType;
  tags: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  links: PresentationLink[];
}

export interface PresentationInput {
  presentationDate: string;
  title: string;
  topicSummary: string;
  speakerNotes: string;
  driveUrl: string;
  fileType: FileType;
  tags: string[];
  links: PresentationLink[];
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  modifiedTime: string;
  webViewLink: string;
  embedUrl: string;
  inferredFileType: FileType;
  shared: boolean;
}

export interface DriveStatusResponse {
  oauthConfigured: boolean;
  configuredVia: 'env' | 'db' | 'none';
  connected: boolean;
  email?: string;
  displayName?: string;
  folderId?: string;
  redirectUri: string;
}

export interface RemotePermissions {
  keyboardInput: boolean;
  mouseControl: boolean;
  clipboardSync: boolean;
  fileTransfer: boolean;
  screenOnly: boolean;
}

export type RemoteSessionStatus = 'waiting' | 'active' | 'terminated';

export interface RemoteIceCandidateItem {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
}

export interface RemoteSession {
  id: string;
  sessionCode: string;
  hostUsername: string;
  hostRole: UserRole;
  controllerUsername: string | null;
  controllerRole: UserRole | null;
  status: RemoteSessionStatus;
  permissions: RemotePermissions;
  offerSdp: string | null;
  answerSdp: string | null;
  hostIce: RemoteIceCandidateItem[];
  controllerIce: RemoteIceCandidateItem[];
  expiresAt: number;
  createdAt: string;
  updatedAt: string;
}

export interface RemoteAuditLog {
  id: number;
  sessionId: string | null;
  actorUsername: string;
  actorRole: UserRole;
  eventType: string;
  details: string;
  createdAt: string;
}

export interface RemoteStepUpStatusResponse {
  verified: boolean;
  expiresAt?: number;
  gmailOtpTarget: string;
  totpEnabled: boolean;
}

export interface RemoteRelayEventItem {
  id: number;
  senderSide: 'host' | 'controller';
  payload: Record<string, unknown>;
}

export interface RemoteRelayResponse {
  session: RemoteSession;
  frameSeq: number;
  frameData: string | null;
  companionLinked: boolean;
  relayRequested: boolean;
  lastEventId: number;
  events: RemoteRelayEventItem[];
}



