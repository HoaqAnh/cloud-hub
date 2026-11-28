CREATE TABLE extension_exchange_codes (
    code_hash VARCHAR(43) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    challenge VARCHAR(43) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX extension_exchange_expiry_idx ON extension_exchange_codes (expires_at);
