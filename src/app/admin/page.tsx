import { AdminAccessGate } from "@/components/admin-access-gate";
import { AdminDashboard } from "@/components/admin-dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminPage() {
  const supabase = await createSupabaseServerClient();
  const getCurrentUser = async () => {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) {
        if (error.name === "AuthSessionMissingError") return null;
        throw error;
      }
      return data.user;
    } catch (error) {
      if (error instanceof Error && error.name === "AuthSessionMissingError") return null;
      throw error;
    }
  };
  const user = await getCurrentUser();

  if (!user) return <AdminAccessGate />;

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (roleError) throw roleError;
  if (!role) return <AdminAccessGate email={user.email ?? ""} />;

  return <AdminDashboard email={user.email ?? ""} />;
}
