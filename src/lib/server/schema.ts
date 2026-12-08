/**
 * The server keeps: who you are (from Google), your latest two backups (sealed), your push
 * endpoints, your reminder time and — for the owner only — a readable mirror of each workout, so
 * Claude can read it next to the watch data in the `health` schema. See docs/arch-health.md.
 *
 * Only `public` is Drizzle's. `health.*` and `mcp_auth.*` belong to ../health-pipeline's migrator.
 */
import type { EntryLog } from "@/lib/store/types";
import { boolean, index, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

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

/**
 * The owner's workouts, mirrored from the snapshot each backup sends (the phone stays the source
 * of truth). Facts only, the same shape as `SessionLog`: nothing derived is stored here, and heart
 * rate is read from `health.instant_sample` by the session's time window. The phone's session id
 * is the key, so a re-sent snapshot overwrites and a deleted session drops out.
 */
export const sessions = pgTable(
  "sessions",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    id: text("id").notNull(),
    /** The phone's calendar day key (YYYY-MM-DD), as `SessionLog.date`. */
    day: text("day").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }).notNull(),
    kind: text("kind").notNull(),
    rotation: smallint("rotation"),
    variant: text("variant"),
    source: text("source").notNull(),
    warmup: boolean("warmup"),
    cooldown: boolean("cooldown"),
    readinessSleep: smallint("readiness_sleep"),
    readinessSoreness: smallint("readiness_soreness"),
    entries: jsonb("entries").$type<EntryLog[]>().notNull(),
    syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] }), index("sessions_user_started_idx").on(t.userId, t.startedAt)],
);
