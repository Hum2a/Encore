import {
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';

const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
  toDriver(value: Uint8Array): Buffer {
    return Buffer.from(value);
  },
  fromDriver(value: unknown): Uint8Array {
    if (value instanceof Uint8Array) return value;
    if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
      return new Uint8Array(value);
    }
    return new Uint8Array(0);
  },
});

/** Durable first-party visitor (encore_vid cookie). */
export const analyticsVisitors = pgTable(
  'analytics_visitors',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    isStaff: boolean('is_staff').notNull().default(false),
    visitCount: integer('visit_count').notNull().default(1),
    pageViewCount: integer('page_view_count').notNull().default(0),
    eventCount: integer('event_count').notNull().default(0),
    totalActiveMs: integer('total_active_ms').notNull().default(0),
    lastDeviceClass: text('last_device_class'),
    lastOs: text('last_os'),
    lastBrowser: text('last_browser'),
    lastLanguage: text('last_language'),
    lastScreen: text('last_screen'),
    lastGeoCountry: text('last_geo_country'),
    lastIpHash: text('last_ip_hash'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('analytics_visitors_user_idx').on(t.userId),
    index('analytics_visitors_last_seen_idx').on(t.lastSeenAt),
  ],
);

export const analyticsDevices = pgTable(
  'analytics_devices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    visitorId: uuid('visitor_id')
      .notNull()
      .references(() => analyticsVisitors.id, { onDelete: 'cascade' }),
    uaHash: text('ua_hash').notNull(),
    deviceClass: text('device_class'),
    os: text('os'),
    browser: text('browser'),
    language: text('language'),
    screen: text('screen'),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('analytics_devices_visitor_idx').on(t.visitorId),
    uniqueIndex('analytics_devices_visitor_ua_uidx').on(t.visitorId, t.uaHash),
  ],
);

export const analyticsEvents = pgTable(
  'analytics_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clientEventId: uuid('client_event_id').notNull(),
    visitorId: uuid('visitor_id')
      .notNull()
      .references(() => analyticsVisitors.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id'),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    deviceId: uuid('device_id').references(() => analyticsDevices.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    ts: timestamp('ts', { withTimezone: true, mode: 'string' }).notNull(),
    path: text('path'),
    referrer: text('referrer'),
    utmSource: text('utm_source'),
    utmMedium: text('utm_medium'),
    utmCampaign: text('utm_campaign'),
    utmContent: text('utm_content'),
    utmTerm: text('utm_term'),
    via: text('via'),
    geoCountry: text('geo_country'),
    deviceClass: text('device_class'),
    isStaff: boolean('is_staff').notNull().default(false),
    ipHash: text('ip_hash'),
    /** Raw IP — never SELECT-granted to encore_app; admin APIs must not return this. */
    ipRaw: text('ip_raw'),
    props: jsonb('props').$type<Record<string, unknown>>(),
    propsBlob: bytea('props_blob'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('analytics_events_client_uidx').on(t.visitorId, t.clientEventId),
    index('analytics_events_ts_idx').on(t.ts),
    index('analytics_events_name_idx').on(t.name),
    index('analytics_events_visitor_ts_idx').on(t.visitorId, t.ts),
    index('analytics_events_user_ts_idx').on(t.userId, t.ts),
    index('analytics_events_session_ts_idx').on(t.sessionId, t.ts),
  ],
);

export const analyticsPlayPaths = pgTable(
  'analytics_play_paths',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    playId: uuid('play_id').notNull(),
    visitorId: uuid('visitor_id')
      .notNull()
      .references(() => analyticsVisitors.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id'),
    codecVersion: integer('codec_version').notNull().default(1),
    moveCount: integer('move_count').notNull().default(0),
    pathBlob: bytea('path_blob').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('analytics_play_paths_play_uidx').on(t.playId),
    index('analytics_play_paths_visitor_idx').on(t.visitorId),
  ],
);

export const analyticsDailyRollups = pgTable(
  'analytics_daily_rollups',
  {
    day: date('day', { mode: 'string' }).notNull(),
    name: text('name').notNull(),
    geoCountry: text('geo_country').notNull().default(''),
    deviceClass: text('device_class').notNull().default(''),
    isStaff: boolean('is_staff').notNull().default(false),
    eventCount: integer('event_count').notNull().default(0),
    visitorCount: integer('visitor_count').notNull().default(0),
  },
  (t) => [
    uniqueIndex('analytics_daily_rollups_uidx').on(
      t.day,
      t.name,
      t.geoCountry,
      t.deviceClass,
      t.isStaff,
    ),
    index('analytics_daily_rollups_day_idx').on(t.day),
  ],
);

export const analyticsBotRejects = pgTable(
  'analytics_bot_rejects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    day: date('day', { mode: 'string' }).notNull(),
    reason: text('reason').notNull(),
    count: integer('count').notNull().default(1),
  },
  (t) => [uniqueIndex('analytics_bot_rejects_uidx').on(t.day, t.reason)],
);

export const analyticsAlertState = pgTable('analytics_alert_state', {
  key: text('key').primaryKey(),
  lastFiredAt: timestamp('last_fired_at', { withTimezone: true, mode: 'string' }),
  meta: jsonb('meta').$type<Record<string, unknown>>(),
});
