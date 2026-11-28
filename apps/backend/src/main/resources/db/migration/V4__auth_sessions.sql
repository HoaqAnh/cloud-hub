CREATE TABLE auth_sessions (
    token_hash VARCHAR(43) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    client_type VARCHAR(16) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    idle_expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX auth_sessions_idle_expiry_idx ON auth_sessions (idle_expires_at);
