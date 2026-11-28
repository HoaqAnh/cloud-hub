package com.cloudhub.cloud.oauth.application;

import com.cloudhub.auth.application.AuthService;
import com.cloudhub.cloud.account.application.CloudAccountService;
import com.cloudhub.cloud.oauth.persistence.OAuthState;
import com.cloudhub.cloud.oauth.persistence.OAuthStateRepository;
import com.cloudhub.provider.ProviderRegistry;
import com.cloudhub.provider.ProviderType;
import com.cloudhub.security.AuthSecrets;
import com.cloudhub.security.TokenCipher;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class OAuthService {
    public static final Duration STATE_LIFETIME = Duration.ofMinutes(10);
    private final OAuthStateRepository states;
    private final OAuthStateService oauthStates;
    private final CloudAccountService accounts;
    private final AuthService auth;
    private final ProviderRegistry providers;
    private final TokenCipher cipher;

    public OAuthService(OAuthStateRepository states, OAuthStateService oauthStates, CloudAccountService accounts,
                        AuthService auth, ProviderRegistry providers, TokenCipher cipher) {
        this.states = states;
        this.oauthStates = oauthStates;
        this.accounts = accounts;
        this.auth = auth;
        this.providers = providers;
        this.cipher = cipher;
    }

    public Start start(UUID userId, ProviderType provider, String browserProof) {
        var user = auth.requireUser(userId);
        var adapter = providers.get(provider);
        String state = AuthSecrets.randomToken();
        String verifier = adapter.createCodeVerifier();
        URI url = adapter.buildAuthorizationUrl(state, adapter.createCodeChallenge(verifier));
        states.save(new OAuthState(state, cipher.encrypt(verifier), AuthSecrets.sha256(browserProof),
            provider, user, Instant.now().plus(STATE_LIFETIME)));
        return new Start(url, state);
    }

    public Completion complete(ProviderType provider, String code, String state, String browserProof) {
        var connection = oauthStates.consume(state, provider, AuthSecrets.sha256(browserProof));
        var adapter = providers.get(provider);
        if (code == null || code.isBlank()) return new Completion(adapter.redirectUri(), false);
        var user = auth.requireUser(connection.userId());
        var tokens = adapter.exchangeCode(code, connection.verifier());
        accounts.link(user, provider, adapter.getAccountInfo(tokens.accessToken()), tokens);
        return new Completion(adapter.redirectUri(), true);
    }

    public record Start(URI authorizationUrl, String state) {}
    public record Completion(URI callbackUri, boolean linked) {}
}
