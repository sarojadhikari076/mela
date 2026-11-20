-- A palace family's function, as its private event (doc 22, P2c; decision 936): made by a booking,
-- never sold, so it takes none of the organisation's live or total events.

-- safe to deploy: a new column with a constant default; the running release never writes it.
ALTER TABLE "event" ADD COLUMN "is_function" BOOLEAN NOT NULL DEFAULT false;
