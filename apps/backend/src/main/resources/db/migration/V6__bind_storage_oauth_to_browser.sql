ALTER TABLE oauth_states ADD COLUMN browser_hash VARCHAR(43);
CREATE INDEX oauth_states_expiry_idx ON oauth_states (expires_at);
