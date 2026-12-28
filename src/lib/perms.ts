export const ROLES = {
  super: { label: "Super administrator", about: "Everything, including custom code and other administrators" },
  admin: { label: "Administrator", about: "Everything except custom code and super administrators" },
  editor: { label: "Editor", about: "Pages, content, media and enquiries" },
  viewer: { label: "Viewer", about: "Can look, cannot change anything" },
} as const;
export type Role = keyof typeof ROLES;
const viewer = ["overview", "content.read", "media.read", "enquiries.read"];
const editor = [...viewer, "content.write", "media.write", "enquiries.write"];
const admin = [...editor, "design", "settings", "email", "reviews", "seo", "tracking", "users", "log"];
const table: Record<Role, string[]> = { viewer, editor, admin, super: [...admin, "code"] };
export const can = (role: string, perm: string) => (table[role as Role] ?? []).includes(perm);
export const permsOf = (role: string) => table[role as Role] ?? [];
