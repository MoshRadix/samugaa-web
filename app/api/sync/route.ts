// app/api/sync/route.ts
// Bulk delta-sync endpoint.
// Clients POST their local changes, receive server changes since `since`.
// Conflict strategy: last-write-wins based on updatedAt timestamps.
import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { getUserFromRequest, unauthorizedResponse } from "@/src/lib/auth";
import { v4 as uuidv4 } from "uuid";

const SyncNoteSchema = z.object({
  id: z.string().optional(),           // server id (if known)
  clientId: z.string(),                // always required
  title: z.string().default("Untitled"),
  content: z.string().default(""),
  isDeleted: z.boolean().default(false),
  clientUpdatedAt: z.string(),         // ISO timestamp
});

const SyncTodoSchema = z.object({
  id: z.string().optional(),
  clientId: z.string(),
  text: z.string(),
  done: z.boolean().default(false),
  dueDate: z.string().nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  tags: z.array(z.string()).default([]),
  isDeleted: z.boolean().default(false),
  clientUpdatedAt: z.string(),
  subtasks: z.array(z.object({
    text: z.string(),
    done: z.boolean().default(false),
    sortOrder: z.number().default(0),
  })).default([]),
});

const SyncRequestSchema = z.object({
  since: z.string().optional(),        // ISO – server sends back changes after this
  notes: z.array(SyncNoteSchema).default([]),
  todos: z.array(SyncTodoSchema).default([]),
});

// ─── POST /api/sync ────────────────────────────────────────────────────────
// Body: { since, notes: [...], todos: [...] }
// Returns: { syncedAt, notes: { created, updated, conflicts, serverChanges }, todos: {...} }

export async function POST(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorizedResponse();

  const deviceId = req.headers.get("X-Device-ID") ?? `device-${uuidv4()}`;

  let body: unknown;
  try { body = await req.json(); } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = SyncRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 422 });

  const { since, notes: clientNotes, todos: clientTodos } = parsed.data;
  const syncedAt = new Date().toISOString();

  // ── Upsert client notes ────────────────────────────────────────────────
  const noteResults = await syncNotes(user.userId, deviceId, clientNotes);

  // ── Upsert client todos ────────────────────────────────────────────────
  const todoResults = await syncTodos(user.userId, deviceId, clientTodos);

  // ── Fetch server changes since `since` ────────────────────────────────
  const sinceDate = since ? new Date(since) : new Date(0);

  const serverNotes = await prisma.note.findMany({
    where: { userId: user.userId, updatedAt: { gt: sinceDate } },
    select: {
      id: true, title: true, content: true, clientId: true,
      isDeleted: true, deletedAt: true, createdAt: true, updatedAt: true,
      syncVersion: true, deviceId: true,
    },
  });

  const serverTodos = await prisma.todo.findMany({
    where: { userId: user.userId, updatedAt: { gt: sinceDate } },
    include: { subtasks: { orderBy: { sortOrder: "asc" } } },
  });

  return Response.json({
    syncedAt,
    notes: {
      ...noteResults,
      serverChanges: serverNotes,
    },
    todos: {
      ...todoResults,
      serverChanges: serverTodos,
    },
  });
}

// ─── Helpers ───────────────────────────────────────────────────────────────

async function syncNotes(
  userId: string,
  deviceId: string,
  clientNotes: z.infer<typeof SyncNoteSchema>[]
) {
  const created: string[] = [];
  const updated: string[] = [];
  const conflicts: Array<{ clientId: string; serverNote: unknown }> = [];

  for (const cn of clientNotes) {
    const clientDate = new Date(cn.clientUpdatedAt);

    // Find by server id or clientId
    const existing = cn.id
      ? await prisma.note.findFirst({ where: { id: cn.id, userId } })
      : await prisma.note.findFirst({ where: { clientId: cn.clientId, userId } });

    if (!existing) {
      // New note – create
      const note = await prisma.note.create({
        data: {
          userId,
          title: cn.title,
          content: cn.content,
          clientId: cn.clientId,
          deviceId,
          isDeleted: cn.isDeleted,
          deletedAt: cn.isDeleted ? new Date() : null,
        },
      });
      created.push(note.id);
    } else {
      // Conflict check: last-write-wins
      if (clientDate >= existing.updatedAt) {
        await prisma.note.update({
          where: { id: existing.id },
          data: {
            title: cn.title,
            content: cn.content,
            deviceId,
            isDeleted: cn.isDeleted,
            deletedAt: cn.isDeleted ? new Date() : null,
            syncVersion: { increment: 1 },
          },
        });
        updated.push(existing.id);
      } else {
        // Server wins – report conflict so client can decide
        conflicts.push({ clientId: cn.clientId, serverNote: existing });
      }
    }
  }

  return { created, updated, conflicts };
}

async function syncTodos(
  userId: string,
  deviceId: string,
  clientTodos: z.infer<typeof SyncTodoSchema>[]
) {
  const created: string[] = [];
  const updated: string[] = [];
  const conflicts: Array<{ clientId: string; serverTodo: unknown }> = [];

  for (const ct of clientTodos) {
    const clientDate = new Date(ct.clientUpdatedAt);

    const existing = ct.id
      ? await prisma.todo.findFirst({ where: { id: ct.id, userId } })
      : await prisma.todo.findFirst({ where: { clientId: ct.clientId, userId } });

    if (!existing) {
      const todo = await prisma.todo.create({
        data: {
          userId,
          text: ct.text,
          done: ct.done,
          dueDate: ct.dueDate ?? null,
          priority: ct.priority,
          tags: ct.tags,
          clientId: ct.clientId,
          deviceId,
          isDeleted: ct.isDeleted,
          subtasks: ct.subtasks.length
            ? { createMany: { data: ct.subtasks } }
            : undefined,
        },
      });
      created.push(todo.id);
    } else {
      if (clientDate >= existing.updatedAt) {
        await prisma.todo.update({
          where: { id: existing.id },
          data: {
            text: ct.text,
            done: ct.done,
            dueDate: ct.dueDate ?? null,
            priority: ct.priority,
            tags: ct.tags,
            deviceId,
            isDeleted: ct.isDeleted,
            syncVersion: { increment: 1 },
          },
        });
        // Replace subtasks
        await prisma.subtask.deleteMany({ where: { todoId: existing.id } });
        if (ct.subtasks.length) {
          await prisma.subtask.createMany({
            data: ct.subtasks.map((s) => ({ ...s, todoId: existing.id })),
          });
        }
        updated.push(existing.id);
      } else {
        conflicts.push({ clientId: ct.clientId, serverTodo: existing });
      }
    }
  }

  return { created, updated, conflicts };
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}
