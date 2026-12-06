import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

// Optional opt-in device transfer. Only authenticated ciphertext is stored;
// the per-transfer encryption key never reaches this database or the server.
export const resumeTransfers = pgTable("resume_transfers", {
  id: text("id").primaryKey(),
  payload: text("payload").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("resume_transfers_expires_at").on(t.expiresAt)]);
