import type { UserRole } from "@/types/domain";

/** Where each role lands after signing in, and where the header's account link points. */
export function homePathFor(role: UserRole): "/admin" | "/technician" | "/account" {
  if (role === "admin") return "/admin";
  return role === "technician" ? "/technician" : "/account";
}
