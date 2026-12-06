import { NextResponse } from "next/server";
import { ApiError } from "@/lib/api-error";

function isDatabaseUnavailable(error: unknown): boolean {
  if (error instanceof Error && error.name === "PrismaClientInitializationError") return true;
  return typeof error === "object" && error !== null && "code" in error && error.code === "P1001";
}

export function apiErrorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (isDatabaseUnavailable(error)) {
    return NextResponse.json(
      { error: { code: "DATABASE_UNAVAILABLE", message: "Database service is unavailable. Start PostgreSQL and check DATABASE_URL." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  console.error("API request failed", error);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "The request could not be completed" } },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}
