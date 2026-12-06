import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { requireUserSession } from "@/lib/auth/authorization";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireUserSession();
    const user = await getPrisma().user.findUnique({
      where: { id: session.userId },
      select: { name: true, phone: true, email: true, role: true },
    });
    if (!user) return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Sign in to continue" } }, { status: 401 });
    return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
