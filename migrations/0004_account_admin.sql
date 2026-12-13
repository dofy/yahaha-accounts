ALTER TABLE user ADD COLUMN bannedAt INTEGER;
ALTER TABLE user ADD COLUMN resetExpiresAt INTEGER;

CREATE TABLE adminAudit (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('ban', 'unban', 'reset')),
  userId TEXT NOT NULL,
  createdAt INTEGER NOT NULL
);

CREATE INDEX admin_audit_created_idx ON adminAudit (createdAt DESC, id DESC);
CREATE INDEX admin_user_created_idx ON user (unixepoch(createdAt) DESC, id DESC);

CREATE TRIGGER revoke_account_credentials
AFTER UPDATE OF bannedAt, recoveryHash ON user
WHEN (OLD.bannedAt IS NULL AND NEW.bannedAt IS NOT NULL)
  OR OLD.recoveryHash IS NOT NEW.recoveryHash
BEGIN
  DELETE FROM oauthAccessToken WHERE userId = NEW.id;
  DELETE FROM oauthRefreshToken WHERE userId = NEW.id;
  DELETE FROM session WHERE userId = NEW.id;
END;

CREATE TRIGGER prevent_blocked_session
BEFORE INSERT ON session
WHEN EXISTS (
  SELECT 1 FROM user WHERE id = NEW.userId
    AND (bannedAt IS NOT NULL OR resetExpiresAt IS NOT NULL)
)
BEGIN
  SELECT RAISE(ABORT, 'Account login is blocked');
END;
