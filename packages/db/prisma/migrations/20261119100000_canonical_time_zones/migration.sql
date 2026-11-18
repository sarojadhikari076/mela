-- Zones are stored by their canonical IANA id (decision 760). Browsers offered legacy spellings,
-- and a Nepal event saved as Asia/Katmandu lost its Bikram Sambat dates. Owned by catalog and discovery.

WITH alias (legacy, canonical) AS (
  VALUES
    ('Asia/Katmandu', 'Asia/Kathmandu'),
    ('Asia/Calcutta', 'Asia/Kolkata'),
    ('Europe/Kiev', 'Europe/Kyiv'),
    ('Asia/Saigon', 'Asia/Ho_Chi_Minh'),
    ('Asia/Rangoon', 'Asia/Yangon'),
    ('Asia/Thimbu', 'Asia/Thimphu'),
    ('Asia/Dacca', 'Asia/Dhaka'),
    ('America/Buenos_Aires', 'America/Argentina/Buenos_Aires'),
    ('Asia/Istanbul', 'Europe/Istanbul')
)
UPDATE "event" SET "timezone" = alias.canonical FROM alias WHERE "event"."timezone" = alias.legacy;

WITH alias (legacy, canonical) AS (
  VALUES
    ('Asia/Katmandu', 'Asia/Kathmandu'),
    ('Asia/Calcutta', 'Asia/Kolkata'),
    ('Europe/Kiev', 'Europe/Kyiv'),
    ('Asia/Saigon', 'Asia/Ho_Chi_Minh'),
    ('Asia/Rangoon', 'Asia/Yangon'),
    ('Asia/Thimbu', 'Asia/Thimphu'),
    ('Asia/Dacca', 'Asia/Dhaka'),
    ('America/Buenos_Aires', 'America/Argentina/Buenos_Aires'),
    ('Asia/Istanbul', 'Europe/Istanbul')
)
UPDATE "city" SET "timezone" = alias.canonical FROM alias WHERE "city"."timezone" = alias.legacy;
