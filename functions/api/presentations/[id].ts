import type { PresentationInput } from '../../../shared/types';
import {
  deletePresentation,
  getPresentationById,
  updatePresentation,
} from '../../_lib/db';
import {
  deletePresentationInDrive,
  getPresentationFromDriveById,
  updatePresentationInDrive,
} from '../../_lib/drive-calendar-store';
import { errorResponse, jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

function parseId(raw: string | string[] | undefined): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  return Number(raw);
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const id = parseId(params.id);
  if (!id) return errorResponse('Invalid presentation ID.', 400);

  const driveRes = await getPresentationFromDriveById(env, id);
  if (driveRes) {
    if (!driveRes.presentation) return errorResponse('Presentation not found.', 404);
    return jsonResponse({ presentation: driveRes.presentation, storage: driveRes.storage });
  }

  const item = await getPresentationById(env.DB, id);
  if (!item) return errorResponse('Presentation not found.', 404);
  return jsonResponse({ presentation: item, storage: 'd1_fallback' });
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const id = parseId(params.id);
  if (!id) return errorResponse('Invalid presentation ID.', 400);

  let body: Partial<PresentationInput>;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const presentationDate = body.presentationDate?.trim() ?? '';
  const title = body.title?.trim() ?? '';
  const driveUrl = body.driveUrl?.trim() ?? '';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(presentationDate)) {
    return errorResponse('Valid presentationDate (YYYY-MM-DD) is required.', 400);
  }
  if (!title) {
    return errorResponse('Presentation title is required.', 400);
  }
  if (!driveUrl) {
    return errorResponse('Google Drive link or presentation URL is required.', 400);
  }

  const payload: PresentationInput = {
    presentationDate,
    title,
    topicSummary: body.topicSummary ?? '',
    speakerNotes: body.speakerNotes ?? '',
    driveUrl,
    fileType: body.fileType ?? 'pptx',
    status: body.status,
    durationMinutes: typeof body.durationMinutes === 'number' ? body.durationMinutes : undefined,
    tags: Array.isArray(body.tags) ? body.tags : [],
    links: Array.isArray(body.links) ? body.links : [],
  };

  try {
    const driveUpdated = await updatePresentationInDrive(env, id, payload);
    if (driveUpdated) {
      if (!driveUpdated.presentation) return errorResponse('Presentation not found.', 404);
      return jsonResponse({
        presentation: driveUpdated.presentation,
        storage: driveUpdated.storage,
      });
    }

    const updated = await updatePresentation(env.DB, id, payload);
    if (!updated) return errorResponse('Presentation not found.', 404);
    return jsonResponse({ presentation: updated, storage: 'd1_fallback' });
  } catch (err) {
    return errorResponse(
      err instanceof Error ? err.message : 'Failed to update presentation.',
      400
    );
  }
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

  const id = parseId(params.id);
  if (!id) return errorResponse('Invalid presentation ID.', 400);

  const driveDeleted = await deletePresentationInDrive(env, id);
  if (driveDeleted) {
    if (!driveDeleted.deleted) return errorResponse('Presentation not found.', 404);
    return jsonResponse({ ok: true, storage: driveDeleted.storage });
  }

  const deleted = await deletePresentation(env.DB, id);
  if (!deleted) return errorResponse('Presentation not found.', 404);
  return jsonResponse({ ok: true, storage: 'd1_fallback' });
};
