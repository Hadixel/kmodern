-- Daily automatic price watch.
--
-- The owner asked for the Datees Shop price update to run on the server every day without a manual
-- apply. The schedule row is seeded once here: enabled, DAILY at 04:00 Tehran, and due immediately
-- so the first run happens after the first deploy. The scheduler then computes nextRunAt from the
-- saved row after every run, and the panel remains free to change the time or switch it off.
INSERT INTO "PriceWatch" (
    "id", "enabled", "mode", "intervalMinutes", "dailyAt", "lastRunAt", "nextRunAt", "createdAt", "updatedAt"
)
VALUES (
    'price-watch', true, 'DAILY', 360, '04:00', NULL,
    (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'),
    (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'),
    (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
)
ON CONFLICT ("id") DO UPDATE SET
    "enabled" = true,
    "mode" = 'DAILY',
    "dailyAt" = COALESCE("PriceWatch"."dailyAt", '04:00'),
    "nextRunAt" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'),
    "updatedAt" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC');
