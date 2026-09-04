import "dotenv/config";

// Tests run against their own throwaway database directory so a test run can
// never touch the developer's local content.
Object.assign(process.env, { NODE_ENV: "test" });
process.env.AUTH_SECRET ??= "test-auth-secret-value-at-least-32-chars-long";
process.env.PGLITE_DIR = "memory://";
process.env.STORAGE_DRIVER = "local";
process.env.EMAIL_DRIVER = "console";
delete process.env.DATABASE_URL;
