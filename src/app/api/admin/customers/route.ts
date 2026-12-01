import { apiErrorResponse, requireAdmin } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const search = url.searchParams.get("q")?.trim().slice(0, 100);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 50) || 50));
    const { supabase } = await requireAdmin();
    const query = supabase
      .from("profiles")
      .select("id, email, full_name, phone, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (!search) {
      const { data, error } = await query;
      if (error) throw error;
      return Response.json({ customers: data });
    }

    const [emailResults, nameResults] = await Promise.all([
      supabase.from("profiles").select("id, email, full_name, phone, created_at, updated_at")
        .ilike("email", `%${search}%`).order("created_at", { ascending: false }).limit(limit),
      supabase.from("profiles").select("id, email, full_name, phone, created_at, updated_at")
        .ilike("full_name", `%${search}%`).order("created_at", { ascending: false }).limit(limit),
    ]);
    if (emailResults.error) throw emailResults.error;
    if (nameResults.error) throw nameResults.error;

    const uniqueCustomers = new Map(
      [...(emailResults.data ?? []), ...(nameResults.data ?? [])].map((customer) => [customer.id, customer]),
    );
    const customers = [...uniqueCustomers.values()]
      .sort((left, right) => right.created_at.localeCompare(left.created_at))
      .slice(0, limit);
    return Response.json({ customers });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
