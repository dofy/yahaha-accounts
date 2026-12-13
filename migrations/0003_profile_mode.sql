-- NULL preserves the previous behavior for existing profiles.
-- Only a fresh default can accept the first saved guest identity.
ALTER TABLE "user" ADD COLUMN "profileMode" TEXT
  CHECK ("profileMode" IN ('default', 'linked', 'custom'));
