package com.cloudhub.cloud.oauth.persistence;

import com.cloudhub.auth.persistence.User;
import com.cloudhub.provider.ProviderType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "oauth_states")
public class OAuthState {
    @Id
    private String state;

    @Column(name = "code_verifier_enc")
    private String codeVerifierEnc;

    @Column(name = "browser_hash", length = 43)
    private String browserHash;

    @Enumerated(EnumType.STRING)
    private ProviderType provider;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "expires_at")
    private Instant expiresAt;

    protected OAuthState() {}

    public OAuthState(String state, String codeVerifierEnc, String browserHash, ProviderType provider,
                      User user, Instant expiresAt) {
        this.state = state;
        this.codeVerifierEnc = codeVerifierEnc;
        this.browserHash = browserHash;
        this.provider = provider;
        this.user = user;
        this.expiresAt = expiresAt;
    }

    public String getState() { return state; }
    public String getBrowserHash() { return browserHash; }
    public String getCodeVerifierEnc() { return codeVerifierEnc; }
    public ProviderType getProvider() { return provider; }
    public User getUser() { return user; }
    public Instant getExpiresAt() { return expiresAt; }
}
