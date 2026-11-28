package com.cloudhub.auth.extension;

import com.cloudhub.auth.session.AuthSessionService;
import com.cloudhub.auth.session.AuthSessionService.ClientType;
import com.cloudhub.security.AuthSecrets;
import java.io.Serializable;
import java.time.Instant;
import java.util.Arrays;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExtensionAuthService {
    public static final String START = "/api/auth/extension/start";
    public static final String TARGET_ATTRIBUTE = ExtensionAuthService.class.getName() + ".target";
    private static final Pattern CALLBACK = Pattern.compile(
        "https://[a-p]{32}\\.chromiumapp\\.org/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]*");
    private static final Pattern VERIFIER = Pattern.compile("[A-Za-z0-9._~-]{43,128}");

    private final ExtensionExchangeCodeRepository codes;
    private final AuthSessionService sessions;
    private final Set<String> callbacks;

    ExtensionAuthService(ExtensionExchangeCodeRepository codes, AuthSessionService sessions,
                         @Value("${cloudhub.extension.callback-urls}") String callbackUrls,
                         @Value("${cloudhub.oidc.enabled}") boolean oidcEnabled) {
        this.codes = codes;
        this.sessions = sessions;
        callbacks = oidcEnabled ? Arrays.stream(callbackUrls.split(",", -1)).map(String::strip)
            .filter(url -> !url.isEmpty()).collect(Collectors.toUnmodifiableSet()) : Set.of();
        if (callbacks.stream().anyMatch(url -> !CALLBACK.matcher(url).matches())) {
            throw new IllegalStateException("Configure exact HTTPS chromiumapp.org extension callback URLs");
        }
    }

    public void requireEnabled() {
        if (callbacks.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    public Target target(String callback, String challenge, String method) {
        requireEnabled();
        if (callback == null || !callbacks.contains(callback) || !AuthSecrets.isToken(challenge)
            || !"S256".equals(method)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid extension callback or PKCE challenge");
        }
        return new Target(callback, challenge);
    }

    @Transactional
    public String complete(UUID userId, Target target) {
        if (!callbacks.contains(target.callback())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        String code = AuthSecrets.randomToken();
        codes.save(new ExtensionExchangeCode(AuthSecrets.sha256(code), userId, target.challenge(),
            Instant.now().plusSeconds(60)));
        return target.callback() + "?code=" + code;
    }

    @Transactional
    public Grant exchange(String code, String verifier) {
        requireEnabled();
        if (!AuthSecrets.isToken(code) || verifier == null || !VERIFIER.matcher(verifier).matches()) return null;
        String hash = AuthSecrets.sha256(code);
        var pending = codes.findById(hash).orElse(null);
        if (pending == null || codes.consume(hash, AuthSecrets.sha256(verifier), Instant.now()) != 1) return null;
        var credential = sessions.open(pending.userId(), ClientType.EXTENSION);
        var access = sessions.refresh(credential.value(), ClientType.EXTENSION).orElseThrow();
        return new Grant(access.accessToken(), access.expiresAt(), credential.value());
    }

    @Scheduled(cron = "0 */15 * * * *", zone = "UTC")
    @Transactional
    public void deleteExpired() {
        codes.deleteExpired(Instant.now());
    }

    public record Target(String callback, String challenge) implements Serializable {}
    public record Grant(String accessToken, Instant expiresAt, String sessionKey) {}
}
