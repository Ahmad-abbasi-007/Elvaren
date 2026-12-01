import { ApiError, apiErrorResponse, readJson, requireUser } from "@/lib/api";
import { addressSchema } from "@/lib/schemas";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const input = await readJson(request, addressSchema);
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("addresses")
      .update(input)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id, recipient_name, phone, country, province, city, area, address_line, postal_code, is_default")
      .single();

    if (error) throw error;
    return Response.json({ address: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("addresses")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError("Address not found.", 404);
    return Response.json({ message: "Address removed." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
