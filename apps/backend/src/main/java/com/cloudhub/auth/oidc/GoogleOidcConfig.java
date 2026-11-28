package com.cloudhub.auth.oidc;

import com.cloudhub.auth.extension.ExtensionAuthService;
import com.cloudhub.auth.extension.ExtensionAuthService.Target;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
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
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestCustomizers;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestRedirectFilter;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizedClientRepository;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.NullSecurityContextRepository;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "cloudhub.oidc.enabled", havingValue = "true")
public class GoogleOidcConfig {
    static final String ISSUER = "https://accounts.google.com";
    static final String BASE = "/api/auth/oidc";
    static final String START = BASE + "/google";
    static final String CALLBACK = START + "/callback";

    @Bean
    @Order(1)
    SecurityFilterChain googleOidcChain(HttpSecurity http, GoogleAccountRegistration registrationService,
                                        GoogleLoginCompletion completion, ExtensionAuthService extension,
                                        @Value("${google.client-id}") String sharedClientId,
                                        @Value("${google.client-secret}") String sharedClientSecret,
                                        @Value("${cloudhub.oidc.client-id}") String oidcClientId,
                                        @Value("${cloudhub.oidc.client-secret}") String oidcClientSecret,
                                        @Value("${cloudhub.oidc.redirect-uri}") URI callback,
                                        @Value("${server.servlet.session.cookie.secure}") boolean secureCookies)
        throws Exception {
        boolean useSharedClient = oidcClientId.isBlank() && oidcClientSecret.isBlank();
        String clientId = useSharedClient ? sharedClientId : oidcClientId;
        String clientSecret = useSharedClient ? sharedClientSecret : oidcClientSecret;
        validateSettings(clientId, clientSecret, callback, secureCookies);
        // The servlet host can be the loopback address used by the frontend proxy.
        var successRedirect = callback.resolve("/login?oidc=success");
        var failureRedirect = callback.resolve("/login?oidc=failed");
        var registration = CommonOAuth2Provider.GOOGLE.getBuilder("google")
            .clientId(clientId).clientSecret(clientSecret).issuerUri(ISSUER)
            .scope("openid", "email").redirectUri(callback.toASCIIString()).build();
        var clients = new InMemoryClientRegistrationRepository(registration);
        var resolver = new DefaultOAuth2AuthorizationRequestResolver(clients, BASE);
        resolver.setAuthorizationRequestCustomizer(OAuth2AuthorizationRequestCustomizers.withPkce());
        var oidcUsers = new OidcUserService();
        oidcUsers.setRetrieveUserInfo(request -> false);

        http.securityMatcher(START, CALLBACK, ExtensionAuthService.START)
            .headers(headers -> headers.referrerPolicy(policy -> policy.policy(ReferrerPolicy.NO_REFERRER)))
            .addFilterBefore(extensionStartFilter(extension), OAuth2AuthorizationRequestRedirectFilter.class)
            .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
            .requestCache(cache -> cache.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
            .securityContext(context -> context.securityContextRepository(new NullSecurityContextRepository()))
            .oauth2Login(login -> login
                .clientRegistrationRepository(clients)
                .authorizedClientRepository(new DiscardingAuthorizedClients())
                .userInfoEndpoint(endpoint -> endpoint.oidcUserService(oidcUsers))
                .authorizationEndpoint(endpoint -> endpoint.authorizationRequestResolver(extensionResolver(resolver))
                    .authorizationRequestRepository(new OidcLoginRequestRepository(Clock.systemUTC())))
                .redirectionEndpoint(endpoint -> endpoint.baseUri(CALLBACK))
                .successHandler((request, response, authentication) -> {
                    var token = ((OidcUser) authentication.getPrincipal()).getIdToken();
                    var userId = registrationService.findOrCreate(ISSUER, token.getSubject());
                    if (request.getAttribute(ExtensionAuthService.TARGET_ATTRIBUTE) instanceof Target target) {
                        response.sendRedirect(extension.complete(userId, target));
                    } else {
                        completion.complete(userId, request, response);
                        response.sendRedirect(successRedirect.toASCIIString());
                    }
                })
                .failureHandler((request, response, failure) ->
                    fail(request, response, failureRedirect)));
        return http.build();
    }

    private static OncePerRequestFilter extensionStartFilter(ExtensionAuthService extension) {
        var matcher = PathPatternRequestMatcher.withDefaults().matcher(ExtensionAuthService.START);
        return new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                throws ServletException, IOException {
                if (matcher.matches(request)) {
                    if (!"GET".equals(request.getMethod())) {
                        response.setStatus(HttpServletResponse.SC_METHOD_NOT_ALLOWED);
                        return;
                    }
                    try {
                        request.setAttribute(ExtensionAuthService.TARGET_ATTRIBUTE, extension.target(
                            request.getParameter("redirect_uri"), request.getParameter("code_challenge"),
                            request.getParameter("code_challenge_method")));
                    } catch (ResponseStatusException failure) {
                        response.setStatus(failure.getStatusCode().value());
                        return;
                    }
                }
                chain.doFilter(request, response);
            }
        };
    }

    private static OAuth2AuthorizationRequestResolver extensionResolver(
        DefaultOAuth2AuthorizationRequestResolver google) {
        return new OAuth2AuthorizationRequestResolver() {
            @Override
            public OAuth2AuthorizationRequest resolve(HttpServletRequest request) {
                if (!(request.getAttribute(ExtensionAuthService.TARGET_ATTRIBUTE) instanceof Target target)) {
                    return google.resolve(request);
                }
                return OAuth2AuthorizationRequest.from(google.resolve(request, "google"))
                    .attributes(attributes -> attributes.put(ExtensionAuthService.TARGET_ATTRIBUTE, target)).build();
            }

            @Override
            public OAuth2AuthorizationRequest resolve(HttpServletRequest request, String registrationId) {
                return google.resolve(request, registrationId);
            }
        };
    }

    private static void fail(HttpServletRequest request, HttpServletResponse response, URI failureRedirect)
        throws IOException {
        if (request.getAttribute(ExtensionAuthService.TARGET_ATTRIBUTE) instanceof Target) {
            response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
        } else {
            response.sendRedirect(failureRedirect.toASCIIString());
        }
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
