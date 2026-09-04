import { handlers } from "@/auth";

/** Auth.js route handler. Node runtime: the credentials flow needs argon2 and the database. */
export const runtime = "nodejs";

export const { GET, POST } = handlers;
