// The two pretend staff users of demo mode. Kept apart from db-demo.ts so that importing them never loads PGlite.
export const GYM_ID = "00000000-0000-0000-0000-00000000000a";
export const USERS = {
  owner: { id: "00000000-0000-0000-0000-0000000000a2", label: "Owner" },
  employee: { id: "00000000-0000-0000-0000-0000000000a1", label: "Reception" },
} as const;
