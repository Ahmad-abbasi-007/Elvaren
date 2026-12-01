import { ZodError, type ZodType } from "zod";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    throw new ApiError("Request body must be valid JSON.", 400);
  }

  try {
    return schema.parse(body);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ApiError(error.issues[0]?.message ?? "Request validation failed.", 400);
    }
    throw error;
  }
}

export function apiErrorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    const databaseCode = error.code;
    if (databaseCode === "23505") {
      return Response.json({ error: "This value already exists." }, { status: 409 });
    }
    if (["23503", "23514", "22P02"].includes(databaseCode)) {
      return Response.json({ error: "The request contains invalid data." }, { status: 400 });
    }
    if (databaseCode === "P0001") {
      return Response.json({ error: "The requested operation conflicts with current store state." }, { status: 409 });
    }
    if (databaseCode === "42501") {
      return Response.json({ error: "You are not authorized to perform this operation." }, { status: 403 });
    }
  }

  console.error("[api] Unhandled request error", error);
  return Response.json({ error: "An unexpected server error occurred." }, { status: 500 });
}

export async function requireUser() {
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");
  const supabase = await createSupabaseServerClient();
  let authResult;

  try {
    authResult = await supabase.auth.getUser();
  } catch (error) {
    if (error instanceof Error && error.name === "AuthSessionMissingError") {
      throw new ApiError("Authentication is required.", 401);
    }
    throw error;
  }

  if (authResult.error || !authResult.data.user) {
    throw new ApiError("Authentication is required.", 401);
  }

  return { supabase, user: authResult.data.user };
}

export async function requireAdmin() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new ApiError("Administrator access is required.", 403);

  return { supabase, user };
}
