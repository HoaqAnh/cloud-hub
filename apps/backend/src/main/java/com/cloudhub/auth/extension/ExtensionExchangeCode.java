package com.cloudhub.auth.extension;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "extension_exchange_codes")
class ExtensionExchangeCode {
    @Id
    @Column(name = "code_hash", length = 43)
    private String codeHash;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false, length = 43)
    private String challenge;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    protected ExtensionExchangeCode() {}

    ExtensionExchangeCode(String codeHash, UUID userId, String challenge, Instant expiresAt) {
        this.codeHash = codeHash;
        this.userId = userId;
        this.challenge = challenge;
        this.expiresAt = expiresAt;
    }

    UUID userId() {
        return userId;
    }
}
