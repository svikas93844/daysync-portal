export type UserRole = 'editor' | 'viewer';

export type FileType = 'pptx' | 'pdf' | 'doc' | 'slides' | 'sheet' | 'other';

export type LinkType = 'related_topic' | 'external' | 'docs' | 'repo';

export type PresentationStatus = 'planned' | 'in_progress' | 'presented' | 'needs_revision';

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
  status?: PresentationStatus;
  durationMinutes?: number;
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
  status?: PresentationStatus;
  durationMinutes?: number;
  tags: string[];
  links: PresentationLink[];
}

export interface DailyTask {
  id: string;
  text: string;
  done: boolean;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  focusGoal: string;
  reflection: string;
  studyMinutes: number;
  tasks: DailyTask[];
  updatedAt: string;
}

export interface DailyLogInput {
  date: string;
  focusGoal: string;
  reflection: string;
  studyMinutes: number;
  tasks: DailyTask[];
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
