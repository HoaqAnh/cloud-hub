package com.cloudhub.auth.session;

import com.cloudhub.security.AuthSecrets;
import com.cloudhub.security.JwtTokens;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthSessionService {
    public enum ClientType { WEB, EXTENSION }

    private final AuthSessionRepository sessions;
    private final JwtTokens tokens;
    private final Duration maxAge;
    private final Duration idleTimeout;
    private final Clock clock = Clock.systemUTC();

    AuthSessionService(AuthSessionRepository sessions, JwtTokens tokens,
                       @Value("${cloudhub.session.max-age}") Duration maxAge,
                       @Value("${cloudhub.session.idle-timeout}") Duration idleTimeout) {
        if (!maxAge.isPositive() || !idleTimeout.isPositive() || idleTimeout.compareTo(maxAge) > 0) {
            throw new IllegalStateException("CloudHub session idle timeout must be positive and at most the max age");
        }
        this.sessions = sessions;
        this.tokens = tokens;
        this.maxAge = maxAge;
        this.idleTimeout = idleTimeout;
    }

    @Transactional
    public Credential open(UUID userId, ClientType client) {
        String key = AuthSecrets.randomToken();
        Instant now = clock.instant();
        sessions.save(new AuthSession(AuthSecrets.sha256(key), userId, client,
            now.plus(maxAge), now.plus(idleTimeout)));
        return new Credential(key, maxAge);
    }

    @Transactional
    public Optional<AccessToken> refresh(String key, ClientType client) {
        return lockedSession(key, client).flatMap(session -> {
            Instant now = clock.instant();
            if (!session.isActive(now)) return Optional.empty();
            session.touch(now.plus(idleTimeout));
            var jwt = tokens.issue(session.userId());
            return Optional.of(new AccessToken(jwt.getTokenValue(), jwt.getExpiresAt()));
        });
    }

    @Transactional
    public void revoke(String key, ClientType client) {
        lockedSession(key, client).ifPresent(sessions::delete);
    }

    @Scheduled(cron = "0 15 * * * *", zone = "UTC")
    @Transactional
    public void deleteExpired() {
        sessions.deleteExpired(clock.instant());
    }

    private Optional<AuthSession> lockedSession(String key, ClientType client) {
        if (!AuthSecrets.isToken(key)) return Optional.empty();
        return sessions.findByTokenHashAndClientType(AuthSecrets.sha256(key), client);
    }

    public record Credential(String value, Duration maxAge) {}
    public record AccessToken(String accessToken, Instant expiresAt) {}
}
