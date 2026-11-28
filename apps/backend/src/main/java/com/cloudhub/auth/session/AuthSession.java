package com.cloudhub.auth.session;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "auth_sessions")
class AuthSession {
    @Id
    @Column(name = "token_hash", length = 43)
    private String tokenHash;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "client_type", length = 16, nullable = false)
    private AuthSessionService.ClientType clientType;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "idle_expires_at", nullable = false)
    private Instant idleExpiresAt;

    protected AuthSession() {}

    AuthSession(String tokenHash, UUID userId, AuthSessionService.ClientType clientType,
                Instant expiresAt, Instant idleExpiresAt) {
        this.tokenHash = tokenHash;
        this.userId = userId;
        this.clientType = clientType;
        this.expiresAt = expiresAt;
        this.idleExpiresAt = idleExpiresAt;
    }

    UUID userId() {
        return userId;
    }

    boolean isActive(Instant now) {
        return expiresAt.isAfter(now) && idleExpiresAt.isAfter(now);
    }

    void touch(Instant nextIdleExpiry) {
        idleExpiresAt = expiresAt.isBefore(nextIdleExpiry) ? expiresAt : nextIdleExpiry;
    }
}
