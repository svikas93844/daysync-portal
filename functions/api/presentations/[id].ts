import type { PresentationInput } from '../../../shared/types';
import {
  deletePresentation,
  getPresentationById,
  updatePresentation,
} from '../../_lib/db';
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

  const item = await getPresentationById(env.DB, id);
  if (!item) return errorResponse('Presentation not found.', 404);
  return jsonResponse({ presentation: item });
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

  try {
    const updated = await updatePresentation(env.DB, id, {
      presentationDate,
      title,
      topicSummary: body.topicSummary ?? '',
      speakerNotes: body.speakerNotes ?? '',
      driveUrl,
      fileType: body.fileType ?? 'pptx',
      tags: Array.isArray(body.tags) ? body.tags : [],
      links: Array.isArray(body.links) ? body.links : [],
    });
    if (!updated) return errorResponse('Presentation not found.', 404);
    return jsonResponse({ presentation: updated });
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

  const deleted = await deletePresentation(env.DB, id);
  if (!deleted) return errorResponse('Presentation not found.', 404);
  return jsonResponse({ ok: true });
};
