import type { FileType } from './types';

export interface ParsedDriveUrl {
  isValid: boolean;
  isGoogleDrive: boolean;
  fileId: string;
  originalUrl: string;
  embedUrl: string;
  openUrl: string;
  inferredFileType: FileType;
  error?: string;
}

const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{15,}$/;

/**
 * Converts shareable Google Drive / Docs / Slides / Sheets links into embeddable
 * preview URLs suitable for an in-browser presentation iframe.
 *
 * Uploaded Office binaries (.pptx/.docx/.xlsx) opened via Drive SDK often carry
 * `docs.google.com/.../edit?usp=drivesdk` or `rtpof=true`, which fail on
 * `docs.google.com/.../preview` (HTTP 500) and must use `drive.google.com/file/d/<ID>/preview`.
 */
export function parseDriveUrl(rawUrl: string, preferredFileType?: FileType): ParsedDriveUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      isValid: false,
      isGoogleDrive: false,
      fileId: '',
      originalUrl: trimmed,
      embedUrl: '',
      openUrl: '',
      inferredFileType: 'other',
      error: 'Please provide a presentation link.',
    };
  }

  // Allow pasting a raw Google Drive file ID directly
  if (DRIVE_ID_REGEX.test(trimmed) && !trimmed.includes('://')) {
    const fileId = trimmed;
    return {
      isValid: true,
      isGoogleDrive: true,
      fileId,
      originalUrl: `https://drive.google.com/file/d/${fileId}/view`,
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      openUrl: `https://drive.google.com/file/d/${fileId}/view`,
      inferredFileType: 'pptx',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      isValid: false,
      isGoogleDrive: false,
      fileId: '',
      originalUrl: trimmed,
      embedUrl: '',
      openUrl: '',
      inferredFileType: 'other',
      error: 'Enter a valid https:// URL or Google Drive share link.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      isValid: false,
      isGoogleDrive: false,
      fileId: '',
      originalUrl: trimmed,
      embedUrl: '',
      openUrl: '',
      inferredFileType: 'other',
      error: 'Only http:// and https:// URLs are supported.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;
  const isOfficeCompatLink =
    parsed.searchParams.get('usp') === 'drivesdk' ||
    parsed.searchParams.get('rtpof') === 'true' ||
    parsed.searchParams.get('sd') === 'true';

  if (host === 'docs.google.com') {
    const slidesMatch = path.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)/);
    if (slidesMatch) {
      const fileId = slidesMatch[1];
      const useDriveFileViewer =
        isOfficeCompatLink || preferredFileType === 'pptx' || preferredFileType === 'pdf';
      return {
        isValid: true,
        isGoogleDrive: true,
        fileId,
        originalUrl: trimmed,
        embedUrl: useDriveFileViewer
          ? `https://drive.google.com/file/d/${fileId}/preview`
          : `https://docs.google.com/presentation/d/${fileId}/preview`,
        openUrl: useDriveFileViewer
          ? `https://drive.google.com/file/d/${fileId}/view`
          : `https://docs.google.com/presentation/d/${fileId}/edit`,
        inferredFileType: useDriveFileViewer ? 'pptx' : 'slides',
      };
    }

    const docMatch = path.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
    if (docMatch) {
      const fileId = docMatch[1];
      const useDriveFileViewer = isOfficeCompatLink || preferredFileType === 'pdf';
      return {
        isValid: true,
        isGoogleDrive: true,
        fileId,
        originalUrl: trimmed,
        embedUrl: useDriveFileViewer
          ? `https://drive.google.com/file/d/${fileId}/preview`
          : `https://docs.google.com/document/d/${fileId}/preview`,
        openUrl: useDriveFileViewer
          ? `https://drive.google.com/file/d/${fileId}/view`
          : `https://docs.google.com/document/d/${fileId}/view`,
        inferredFileType: 'doc',
      };
    }

    const sheetMatch = path.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (sheetMatch) {
      const fileId = sheetMatch[1];
      const useDriveFileViewer = isOfficeCompatLink || preferredFileType === 'pdf';
      return {
        isValid: true,
        isGoogleDrive: true,
        fileId,
        originalUrl: trimmed,
        embedUrl: useDriveFileViewer
          ? `https://drive.google.com/file/d/${fileId}/preview`
          : `https://docs.google.com/spreadsheets/d/${fileId}/preview`,
        openUrl: useDriveFileViewer
          ? `https://drive.google.com/file/d/${fileId}/view`
          : `https://docs.google.com/spreadsheets/d/${fileId}/view`,
        inferredFileType: 'sheet',
      };
    }
  }

  // Google Drive: https://drive.google.com/file/d/<ID>/view or ?id=<ID>
  if (host === 'drive.google.com') {
    const fileMatch = path.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    const queryId = parsed.searchParams.get('id');
    const fileId = fileMatch?.[1] ?? (queryId && DRIVE_ID_REGEX.test(queryId) ? queryId : '');

    if (fileId) {
      return {
        isValid: true,
        isGoogleDrive: true,
        fileId,
        originalUrl: trimmed,
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        openUrl: `https://drive.google.com/file/d/${fileId}/view`,
        inferredFileType: preferredFileType || 'pptx',
      };
    }

    return {
      isValid: false,
      isGoogleDrive: true,
      fileId: '',
      originalUrl: trimmed,
      embedUrl: '',
      openUrl: trimmed,
      inferredFileType: 'other',
      error: 'Could not find a Google Drive file ID in that URL.',
    };
  }

  // Non-Drive URL (e.g., direct PDF or external slide deck)
  const lowerPath = path.toLowerCase();
  const inferredFileType: FileType = lowerPath.endsWith('.pdf')
    ? 'pdf'
    : lowerPath.endsWith('.ppt') || lowerPath.endsWith('.pptx')
      ? 'pptx'
      : 'other';

  return {
    isValid: true,
    isGoogleDrive: false,
    fileId: '',
    originalUrl: trimmed,
    embedUrl: trimmed,
    openUrl: trimmed,
    inferredFileType,
  };
}
