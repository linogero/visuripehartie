-- Additive column for NGO-managed individual-case partner profiles.
-- Safe to re-run only through the prepare script, which checks PRAGMA table_info first.
ALTER TABLE "Institution" ADD COLUMN "profileKind" TEXT NOT NULL DEFAULT 'STANDARD';
