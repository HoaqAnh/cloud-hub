package com.cloudhub.auth.oidc;

import com.cloudhub.auth.persistence.OidcIdentity;
import com.cloudhub.auth.persistence.OidcIdentityRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.net.URI;
import java.time.Clock;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestCustomizers;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizedClientRepository;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.NullSecurityContextRepository;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "cloudhub.oidc.enabled", havingValue = "true")
public class GoogleOidcConfig {
    static final String ISSUER = "https://accounts.google.com";
    static final String BASE = "/api/auth/oidc";
    static final String START = BASE + "/google";
    static final String CALLBACK = START + "/callback";

    @Bean
    @Order(1)
    SecurityFilterChain googleOidcChain(HttpSecurity http, OidcIdentityRepository identities,
                                        GoogleLoginCompletion completion,
                                        @Value("${cloudhub.oidc.client-id}") String clientId,
                                        @Value("${cloudhub.oidc.client-secret}") String clientSecret,
                                        @Value("${cloudhub.oidc.redirect-uri}") URI callback,
                                        @Value("${server.servlet.session.cookie.secure}") boolean secureCookies)
        throws Exception {
        validateSettings(clientId, clientSecret, callback, secureCookies);
        var registration = CommonOAuth2Provider.GOOGLE.getBuilder("google")
            .clientId(clientId).clientSecret(clientSecret).issuerUri(ISSUER)
            .scope("openid").redirectUri(callback.toASCIIString()).build();
        var clients = new InMemoryClientRegistrationRepository(registration);
        var resolver = new DefaultOAuth2AuthorizationRequestResolver(clients, BASE);
        resolver.setAuthorizationRequestCustomizer(OAuth2AuthorizationRequestCustomizers.withPkce());

        http.securityMatcher(START, CALLBACK)
            .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
            .requestCache(cache -> cache.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
            .securityContext(context -> context.securityContextRepository(new NullSecurityContextRepository()))
            .oauth2Login(login -> login
                .clientRegistrationRepository(clients)
                .authorizedClientRepository(new DiscardingAuthorizedClients())
                .authorizationEndpoint(endpoint -> endpoint.authorizationRequestResolver(resolver)
                    .authorizationRequestRepository(new OidcLoginRequestRepository(Clock.systemUTC())))
                .redirectionEndpoint(endpoint -> endpoint.baseUri(CALLBACK))
                .successHandler((request, response, authentication) -> {
                    var token = ((OidcUser) authentication.getPrincipal()).getIdToken();
                    var identity = identities.findById(new OidcIdentity.Key(ISSUER, token.getSubject()));
                    if (identity.isEmpty()) {
                        response.sendRedirect("/login?oidc=denied");
                        return;
                    }
                    completion.complete(identity.get().getUserId(), request, response);
                })
                .failureHandler((request, response, failure) -> response.sendRedirect("/login?oidc=failed")));
        return http.build();
    }

    private static void validateSettings(String clientId, String secret, URI callback, boolean secureCookies) {
        boolean loopback = callback.getHost() != null && Set.of("localhost", "127.0.0.1", "[::1]")
            .contains(callback.getHost());
        boolean usesHttps = "https".equals(callback.getScheme());
        if (clientId.isBlank() || secret.isBlank() || callback.getHost() == null
            || callback.getRawUserInfo() != null || callback.getRawQuery() != null || callback.getRawFragment() != null
            || !CALLBACK.equals(callback.getRawPath()) || (!usesHttps && !(loopback && "http".equals(callback.getScheme())))
            || (!loopback && !secureCookies)) {
            throw new IllegalStateException("Configure Google OIDC credentials, exact callback URL and secure cookies");
        }
    }

    private static final class DiscardingAuthorizedClients implements OAuth2AuthorizedClientRepository {
        @Override
        public <T extends OAuth2AuthorizedClient> T loadAuthorizedClient(String registrationId,
            Authentication principal, HttpServletRequest request) {
            return null;
        }

        @Override
        public void saveAuthorizedClient(OAuth2AuthorizedClient client, Authentication principal,
                                         HttpServletRequest request, HttpServletResponse response) {}

        @Override
        public void removeAuthorizedClient(String registrationId, Authentication principal,
                                           HttpServletRequest request, HttpServletResponse response) {}
    }
}
