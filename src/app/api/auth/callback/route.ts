import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextPath = url.searchParams.get("next");
  let safePath = "/";
  if (nextPath?.startsWith("/")) {
    try {
      const target = new URL(nextPath, url.origin);
      if (target.origin === url.origin) {
        safePath = `${target.pathname}${target.search}${target.hash}`;
      }
    } catch {
      safePath = "/";
    }
  }

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("[auth] Auth callback failed", error.message);
      return NextResponse.redirect(new URL("/?authError=confirmation", url));
    }
  }

  return NextResponse.redirect(new URL(safePath, url));
}
