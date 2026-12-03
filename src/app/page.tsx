import { redirect } from "next/navigation";
import { getMyToken } from "@/services/utils/helpers/getMyToken";
import { roleHome } from "@/lib/roleHome";

export default async function HomePage() {
  const token = await getMyToken();
  if (!token) redirect("/signin");
  redirect(roleHome(token.role));
}
