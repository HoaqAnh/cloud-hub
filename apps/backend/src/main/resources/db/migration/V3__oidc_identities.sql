CREATE TABLE oidc_identities (
    issuer VARCHAR(255) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    PRIMARY KEY (issuer, subject)
);
