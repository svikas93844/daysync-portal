import type { PresentationInput } from '../../../shared/types';
import { createPresentation, listPresentations } from '../../_lib/db';
import {
  createPresentationInDrive,
  listPresentationsFromDrive,
} from '../../_lib/drive-calendar-store';
import { errorResponse, jsonResponse, requireAuth } from '../../_lib/http';
import type { Env } from '../../_lib/types';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const url = new URL(request.url);
  const month = url.searchParams.get('month');
  const date = url.searchParams.get('date');
  const query = url.searchParams.get('q');

  try {
    const driveRes = await listPresentationsFromDrive(env, { month, date, query });
    if (driveRes) {
      return jsonResponse({
        presentations: driveRes.presentations,
        storage: driveRes.storage,
      });
    }
  } catch (err) {
    return errorResponse(
      err instanceof Error ? err.message : 'Failed to load calendar logs from Google Drive.',
      502
    );
  }

  const presentations = await listPresentations(env.DB, { month, date, query });
  return jsonResponse({ presentations, storage: 'd1_fallback' });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await requireAuth(request, env, 'editor');
  if ('response' in auth) return auth.response;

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
    status: body.status ?? 'planned',
    durationMinutes: typeof body.durationMinutes === 'number' ? body.durationMinutes : 30,
    tags: Array.isArray(body.tags) ? body.tags : [],
    links: Array.isArray(body.links) ? body.links : [],
  };

  try {
    const driveCreated = await createPresentationInDrive(env, payload, auth.user.username);
    if (driveCreated) {
      return jsonResponse(
        { presentation: driveCreated.presentation, storage: driveCreated.storage },
        201
      );
    }

    const created = await createPresentation(env.DB, payload, auth.user.username);
    return jsonResponse({ presentation: created, storage: 'd1_fallback' }, 201);
  } catch (err) {
    return errorResponse(
      err instanceof Error ? err.message : 'Failed to create presentation.',
      400
    );
  }
};
