package com.cloudhub.cloud.oauth.application;

import com.cloudhub.cloud.oauth.persistence.OAuthStateRepository;
import com.cloudhub.provider.ProviderType;
import com.cloudhub.security.TokenCipher;
import java.time.Instant;
import java.util.UUID;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OAuthStateService {
    private final OAuthStateRepository states;
    private final TokenCipher cipher;

    public OAuthStateService(OAuthStateRepository states, TokenCipher cipher) {
        this.states = states;
        this.cipher = cipher;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Connection consume(String state, ProviderType provider, String browserHash) {
        Instant now = Instant.now();
        var pending = states.findById(state)
            .filter(candidate -> candidate.getProvider() == provider && browserHash.equals(candidate.getBrowserHash()))
            .orElseThrow(OAuthStateService::invalidState);
        if (states.consume(state, provider, browserHash, now) != 1) throw invalidState();
        return new Connection(pending.getUser().getId(), cipher.decrypt(pending.getCodeVerifierEnc()));
    }

    @Scheduled(cron = "0 */15 * * * *", zone = "UTC")
    @Transactional
    public void deleteExpired() {
        states.deleteExpired(Instant.now());
    }

    private static IllegalArgumentException invalidState() {
        return new IllegalArgumentException("Invalid or expired OAuth state");
    }

    public record Connection(UUID userId, String verifier) {}
}
