import { apiErrorResponse, readJson, requireUser } from "@/lib/api";
import { addressSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("addresses")
      .select("id, recipient_name, phone, country, province, city, area, address_line, postal_code, is_default, created_at, updated_at")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return Response.json({ addresses: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await readJson(request, addressSchema);
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("addresses")
      .insert({ ...input, user_id: user.id })
      .select("id, recipient_name, phone, country, province, city, area, address_line, postal_code, is_default")
      .single();

    if (error) throw error;
    return Response.json({ address: data }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
