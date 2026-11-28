package com.cloudhub.auth.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.UUID;

@Entity
@Table(name = "oidc_identities")
public class OidcIdentity {
    @EmbeddedId
    private Key key;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    protected OidcIdentity() {}

    public OidcIdentity(Key key, UUID userId) {
        this.key = key;
        this.userId = userId;
    }

    public UUID getUserId() {
        return userId;
    }

    @Embeddable
    public record Key(String issuer, String subject) implements Serializable {}
}
