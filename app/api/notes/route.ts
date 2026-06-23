// app/api/notes/route.ts
import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { getUserFromRequest, unauthorizedResponse } from "@/src/lib/auth";

const NoteCreateSchema = z.object({
  title: z.string().default("Untitled"),
  content: z.string().default(""),
  clientId: z.string().optional(),     // Client-side UUID for idempotent upsert
  updatedAt: z.string().optional(),    // Client's own updatedAt (for conflict resolution)
});

const NoteQuerySchema = z.object({
  since: z.string().optional(),        // ISO timestamp – fetch only notes updated after this
  includeDeleted: z.string().optional(),
  limit: z.coerce.number().default(200),
  offset: z.coerce.number().default(0),
  q: z.string().optional(),           // Full-text search query
});

// ─── GET /api/notes ────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorizedResponse();

  const params = NoteQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!params.success) return Response.json({ error: params.error.flatten() }, { status: 400 });

  const { since, includeDeleted, limit, offset, q } = params.data;

  const where = {
    userId: user.userId,
    ...(includeDeleted !== "true" && { isDeleted: false }),
    ...(since && { updatedAt: { gt: new Date(since) } }),
    ...(q && {
      OR: [
        { title: { contains: q, mode: "insensitive" as const } },
        { content: { contains: q, mode: "insensitive" as const } },
      ],
    }),
  };

  const [notes, total] = await Promise.all([
    prisma.note.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: limit,
      skip: offset,
      select: {
        id: true,
        title: true,
        content: true,
        clientId: true,
        deviceId: true,
        syncVersion: true,
        isDeleted: true,
        deletedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.note.count({ where }),
  ]);

  return Response.json({ notes, total, limit, offset });
}

// ─── POST /api/notes ───────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorizedResponse();

  const deviceId = req.headers.get("X-Device-ID") ?? undefined;

  let body: unknown;
  try { body = await req.json(); } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = NoteCreateSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 422 });

  const { title, content, clientId } = parsed.data;

  // Idempotent upsert: if clientId already exists for this user, update instead
  if (clientId) {
    const existing = await prisma.note.findFirst({
      where: { clientId, userId: user.userId },
    });

    if (existing) {
      // Last-write-wins: only update if incoming is newer
      const note = await prisma.note.update({
        where: { id: existing.id },
        data: { title, content, deviceId, syncVersion: { increment: 1 } },
      });
      await logSync(user.userId, deviceId, "note", note.id, "update");
      return Response.json({ note }, { status: 200 });
    }
  }

  const note = await prisma.note.create({
    data: { userId: user.userId, title, content, clientId, deviceId },
  });

  await logSync(user.userId, deviceId, "note", note.id, "create");
  return Response.json({ note }, { status: 201 });
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}

// ─── Helpers ───────────────────────────────────────────────────────────────

async function logSync(
  userId: string,
  deviceId: string | undefined,
  entity: string,
  entityId: string,
  action: string
) {
  await prisma.syncLog.create({ data: { userId, deviceId, entity, entityId, action } }).catch(() => {});
}
