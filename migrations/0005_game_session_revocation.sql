ALTER TABLE user ADD COLUMN gameSessionsRevokedAt INTEGER NOT NULL DEFAULT 0;

UPDATE user SET gameSessionsRevokedAt = history.revokedAt
FROM (
  SELECT userId, MAX(createdAt) AS revokedAt
  FROM adminAudit
  WHERE action IN ('ban', 'reset')
  GROUP BY userId
) AS history
WHERE user.id = history.userId;

DROP TRIGGER revoke_account_credentials;
CREATE TRIGGER revoke_account_credentials
AFTER UPDATE OF bannedAt, recoveryHash ON user
WHEN (OLD.bannedAt IS NULL AND NEW.bannedAt IS NOT NULL)
  OR OLD.recoveryHash IS NOT NEW.recoveryHash
BEGIN
  UPDATE user SET gameSessionsRevokedAt = max(
    OLD.gameSessionsRevokedAt, CAST(unixepoch('subsec') * 1000 AS INTEGER)
  ) WHERE id = NEW.id;
  DELETE FROM oauthAccessToken WHERE userId = NEW.id;
  DELETE FROM oauthRefreshToken WHERE userId = NEW.id;
  DELETE FROM session WHERE userId = NEW.id;
END;
