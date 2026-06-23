// app/api/auth/route.ts
import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { hashPassword, comparePassword, signToken } from "@/src/lib/auth";

// ─── Schemas ───────────────────────────────────────────────────────────────

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().optional(),
  deviceName: z.string().default("Unknown Device"),
  platform: z.enum(["ios", "android", "electron", "web"]).default("web"),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  deviceName: z.string().optional(),
  platform: z.enum(["ios", "android", "electron", "web"]).optional(),
  pushToken: z.string().optional(),
});

// ─── POST /api/auth  (body: { action: "register"|"login", ...fields }) ─────

export async function POST(req: NextRequest) {
  // Handle CORS preflight
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { action, ...rest } = body as { action?: string; [k: string]: unknown };

  // ── Register ───────────────────────────────────────────────────────────
  if (action === "register") {
    const parsed = RegisterSchema.safeParse(rest);
    if (!parsed.success) {
      return Response.json({ error: parsed.error.flatten() }, { status: 422 });
    }

    const { email, password, name, deviceName, platform } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return Response.json({ error: "Email already registered" }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email, passwordHash, name },
    });

    // Register first device
    const device = await prisma.device.create({
      data: { userId: user.id, name: deviceName, platform },
    });

    const token = signToken({ userId: user.id, email: user.email });
    return Response.json({
      token,
      user: { id: user.id, email: user.email, name: user.name },
      deviceId: device.id,
    }, { status: 201 });
  }

  // ── Login ──────────────────────────────────────────────────────────────
  if (action === "login") {
    const parsed = LoginSchema.safeParse(rest);
    if (!parsed.success) {
      return Response.json({ error: parsed.error.flatten() }, { status: 422 });
    }

    const { email, password, deviceName, platform, pushToken } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return Response.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      return Response.json({ error: "Invalid credentials" }, { status: 401 });
    }

    // Upsert device record
    let deviceId: string | undefined;
    const incomingDeviceId = (rest as Record<string, string>).deviceId;

    if (incomingDeviceId) {
      // Update existing device
      const updated = await prisma.device.updateMany({
        where: { id: incomingDeviceId, userId: user.id },
        data: {
          lastSeenAt: new Date(),
          ...(pushToken && { pushToken }),
          ...(platform && { platform }),
        },
      });
      if (updated.count > 0) deviceId = incomingDeviceId;
    }

    if (!deviceId && deviceName) {
      const device = await prisma.device.create({
        data: {
          userId: user.id,
          name: deviceName,
          platform: platform ?? "web",
          pushToken,
        },
      });
      deviceId = device.id;
    }

    const token = signToken({ userId: user.id, email: user.email });
    return Response.json({
      token,
      user: { id: user.id, email: user.email, name: user.name },
      deviceId,
    });
  }

  // ── Get devices ───────────────────────────────────────────────────────
  if (action === "devices") {
    // Requires token – handled by a GET /api/auth?action=devices route instead
    return Response.json({ error: "Use GET /api/auth?action=devices" }, { status: 400 });
  }

  return Response.json({ error: "Unknown action. Use 'register' or 'login'." }, { status: 400 });
}

// ─── GET /api/auth?action=devices  (auth required) ───────────────────────

export async function GET(req: NextRequest) {
  const { getUserFromRequest, unauthorizedResponse } = await import("@/src/lib/auth");
  const user = getUserFromRequest(req);
  if (!user) return unauthorizedResponse();

  const action = req.nextUrl.searchParams.get("action");

  if (action === "devices") {
    const devices = await prisma.device.findMany({
      where: { userId: user.userId },
      orderBy: { lastSeenAt: "desc" },
    });
    return Response.json({ devices });
  }

  if (action === "me") {
    const found = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { id: true, email: true, name: true, createdAt: true },
    });
    if (!found) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ user: found });
  }

  return Response.json({ error: "Unknown action" }, { status: 400 });
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}
