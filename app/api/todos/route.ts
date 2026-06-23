// app/api/todos/route.ts
import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { getUserFromRequest, unauthorizedResponse } from "@/src/lib/auth";

const TodoCreateSchema = z.object({
  text: z.string().min(1),
  done: z.boolean().default(false),
  dueDate: z.string().optional(),          // "YYYY-MM-DD"
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  tags: z.array(z.string()).default([]),
  clientId: z.string().optional(),
  subtasks: z
    .array(
      z.object({
        text: z.string(),
        done: z.boolean().default(false),
        sortOrder: z.number().default(0),
      })
    )
    .optional(),
});

const TodoQuerySchema = z.object({
  since: z.string().optional(),
  includeDeleted: z.string().optional(),
  done: z.string().optional(),             // "true" | "false"
  priority: z.string().optional(),
  tag: z.string().optional(),
  dueDateFrom: z.string().optional(),
  dueDateTo: z.string().optional(),
  limit: z.coerce.number().default(500),
  offset: z.coerce.number().default(0),
});

// ─── GET /api/todos ────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorizedResponse();

  const params = TodoQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!params.success) return Response.json({ error: params.error.flatten() }, { status: 400 });

  const { since, includeDeleted, done, priority, tag, dueDateFrom, dueDateTo, limit, offset } =
    params.data;

  const where: Record<string, unknown> = {
    userId: user.userId,
    ...(includeDeleted !== "true" && { isDeleted: false }),
    ...(since && { updatedAt: { gt: new Date(since) } }),
    ...(done !== undefined && { done: done === "true" }),
    ...(priority && { priority }),
    ...(tag && { tags: { has: tag } }),
    ...(dueDateFrom || dueDateTo
      ? {
          dueDate: {
            ...(dueDateFrom && { gte: dueDateFrom }),
            ...(dueDateTo && { lte: dueDateTo }),
          },
        }
      : {}),
  };

  const [todos, total] = await Promise.all([
    prisma.todo.findMany({
      where,
      include: { subtasks: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ done: "asc" }, { dueDate: "asc" }, { createdAt: "asc" }],
      take: limit,
      skip: offset,
    }),
    prisma.todo.count({ where }),
  ]);

  return Response.json({ todos, total, limit, offset });
}

// ─── POST /api/todos ───────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorizedResponse();

  const deviceId = req.headers.get("X-Device-ID") ?? undefined;

  let body: unknown;
  try { body = await req.json(); } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = TodoCreateSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 422 });

  const { text, done, dueDate, priority, tags, clientId, subtasks } = parsed.data;

  // Idempotent upsert via clientId
  if (clientId) {
    const existing = await prisma.todo.findFirst({
      where: { clientId, userId: user.userId },
      include: { subtasks: true },
    });
    if (existing) {
      const todo = await prisma.todo.update({
        where: { id: existing.id },
        data: { text, done, dueDate, priority, tags, deviceId, syncVersion: { increment: 1 } },
        include: { subtasks: true },
      });
      return Response.json({ todo }, { status: 200 });
    }
  }

  const todo = await prisma.todo.create({
    data: {
      userId: user.userId,
      text,
      done,
      dueDate,
      priority,
      tags,
      clientId,
      deviceId,
      subtasks: subtasks
        ? { createMany: { data: subtasks } }
        : undefined,
    },
    include: { subtasks: true },
  });

  await prisma.syncLog.create({
    data: { userId: user.userId, deviceId, entity: "todo", entityId: todo.id, action: "create" },
  }).catch(() => {});

  return Response.json({ todo }, { status: 201 });
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}
