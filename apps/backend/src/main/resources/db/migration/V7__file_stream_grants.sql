CREATE TABLE file_stream_grants (
    reference VARCHAR(43) PRIMARY KEY,
    browser_hash VARCHAR(43) NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES cloud_accounts(id) ON DELETE CASCADE,
    file_id TEXT NOT NULL,
    inline_preview BOOLEAN NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX file_stream_grants_expiry_idx ON file_stream_grants (expires_at);
CREATE INDEX file_stream_grants_account_idx ON file_stream_grants (account_id);
