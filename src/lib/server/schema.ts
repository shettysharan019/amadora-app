/**
 * The server keeps as little as possible: who you are (from Google), your latest two backups
 * (encrypted, opaque to the server's own queries), your push endpoints and your reminder time.
 * No workout rows, ever — those live on the phone. See docs/arch-backup.md.
 */
import { boolean, integer, pgTable, primaryKey, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  googleSub: text("google_sub").notNull().unique(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  /** The phone's day key of the last finished workout, sent with each backup; quiets that day's reminder. */
  lastTrainedOn: text("last_trained_on"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Slot 0 is the latest snapshot, slot 1 the one before it: a bad upload never wipes a good one. */
export const backups = pgTable(
  "backups",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slot: smallint("slot").notNull(),
    /** base64(iv ‖ ciphertext ‖ tag) of the gzipped snapshot, AES-256-GCM with BACKUP_KEY. */
    data: text("data").notNull(),
    bytes: integer("bytes").notNull(),
    sessions: integer("sessions").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.slot] })],
);

export const pushSubscriptions = pgTable("push_subscriptions", {
  endpoint: text("endpoint").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One reminder per person. `cronJobId` is their job at cron-job.org, which calls us at that time. */
export const reminders = pgTable("reminders", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  time: text("time").notNull(),
  timeZone: text("time_zone").notNull(),
  /** 0 = Sunday … 6 = Saturday, as a comma list. */
  days: text("days").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  cronJobId: integer("cron_job_id"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
