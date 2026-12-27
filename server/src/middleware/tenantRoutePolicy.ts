// Explicit allowlist: no implicit access to newly added admin endpoints.
export type TenantModule = "email" | "automation" | "directory" | "collections" | "integrations";
const id = "[a-f0-9]{24}";
const read: Record<TenantModule, string[]> = {
  email: ["/engagement/settings", "/engagement/inbox", "/engagement/inbox/"+id, "/media", "/campaigns", "/campaigns/"+id, "/campaigns/"+id+"/recipients", "/campaigns/"+id+"/runs", "/campaigns/"+id+"/runs/"+id, "/campaigns/"+id+"/runs/"+id+"/recipients", "/contacts", "/templates", "/templates/"+id, "/template-library", "/template-library/"+id, "/configuration", "/senders", "/suppression"],
  automation: ["", "/options", "/audience", "/"+id, "/"+id+"/executions"],
  directory: ["/customers", "/groups", "/groups/"+id+"/members", "/preferences/suppressions", "/preferences/reviews"],
  collections: ["", "/products", "/options", "/"+id, "/"+id+"/products"],
  integrations: ["", "/"+id+"/products"],
};
const write: Record<TenantModule, Record<string,string[]>> = {
  email: {
    POST: ["/engagement/inbox/"+id+"/reply", "/media", "/campaigns", "/audience/import", "/campaigns/"+id+"/recipients", "/campaigns/"+id+"/recipients/audience-selection", "/campaigns/"+id+"/trigger", "/campaigns/"+id+"/schedule", "/campaigns/"+id+"/cancel-schedule", "/campaigns/"+id+"/control", "/templates", "/suppression"],
    PATCH: ["/campaigns/"+id, "/templates/"+id],
    DELETE: ["/campaigns/"+id+"/recipients/"+id],
  },
  automation: { POST: ["", "/preview-schedule", "/"+id+"/activate", "/"+id+"/pause", "/"+id+"/archive", "/"+id+"/run"], PATCH: ["/"+id] },
  directory: { POST: ["/customers/sync", "/customers/resolve", "/groups", "/groups/"+id+"/archive", "/groups/"+id+"/restore", "/groups/"+id+"/members", "/groups/resolve", "/preferences/suppress"], PATCH: ["/groups/"+id], DELETE: ["/groups/"+id+"/members"] },
  collections: { POST: ["", "/preview", "/"+id+"/archive"], PATCH: ["/"+id] },
  integrations: {},
};
export function allowsTenantRoute(module: TenantModule, role: string, organizationId: string | null, method: string, path: string): boolean {
  if (role === "super-admin") return true;
  if (!organizationId || !["organization-admin","campaign-manager","viewer"].includes(role)) return false;
  const match = /^\/admin\/([a-f0-9]{24})(\/[^?#%]*)?$/i.exec(path);
  if (!match || match[1].toLowerCase() !== organizationId.toLowerCase()) return false;
  const endpoint = (match[2] || "").replace(/\/$/, "");
  if (module === "email" && method === "PATCH" && endpoint === "/engagement/settings") return role === "organization-admin";
  const routes = method === "GET" || method === "HEAD" ? read[module] :
    role === "viewer" ? [] : write[module][method] || [];
  return routes.some(route => new RegExp("^"+route+"$", "i").test(endpoint));
}
