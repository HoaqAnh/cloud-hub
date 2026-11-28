package com.cloudhub.auth.oidc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudhub.auth.persistence.OidcIdentity;
import com.cloudhub.cloud.account.persistence.CloudAccount;
import com.cloudhub.cloud.account.persistence.CloudAccountRepository;
import com.cloudhub.provider.ProviderType;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.cloudhub.auth.persistence.OidcIdentityRepository;
import com.cloudhub.auth.persistence.User;
import com.cloudhub.auth.persistence.UserRepository;
import com.cloudhub.auth.session.AuthSessionService;
import com.cloudhub.auth.session.AuthSessionService.ClientType;
import com.cloudhub.security.AuthSecrets;
import com.cloudhub.security.JwtTokens;
import jakarta.servlet.http.Cookie;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Date;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.client.endpoint.OAuth2AccessTokenResponseClient;
import org.springframework.security.oauth2.client.endpoint.OAuth2AuthorizationCodeGrantRequest;
import org.springframework.security.oauth2.client.oidc.authentication.OidcIdTokenDecoderFactory;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.endpoint.OAuth2AccessTokenResponse;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoderFactory;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.util.UriComponentsBuilder;

@SpringBootTest(properties = {
    "cloudhub.oidc.enabled=true",
    "google.client-id=test-client", "google.client-secret=simulated-google-signing-secret-for-tests",
    "cloudhub.oidc.client-id=", "cloudhub.oidc.client-secret="
})
@Import(GoogleOidcTest.SimulatedGoogle.class)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class GoogleOidcTest {
    private static final String FRONTEND = "http://localhost:5173";
    private static final String BACKEND_CALLBACK = "http://127.0.0.1:8080" + GoogleOidcConfig.CALLBACK;
    private static final String LOGIN_SUCCESS = FRONTEND + "/login?oidc=success";
    private static final String LOGIN_FAILURE = FRONTEND + "/login?oidc=failed";

    @Autowired MockMvc mvc;
    @Autowired OidcIdentityRepository identities;
    @Autowired UserRepository users;
    @Autowired CloudAccountRepository accounts;
    @Autowired AuthSessionService sessions;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtTokens tokens;

    @Test
    void startsGoogleCodeFlowWithPkceNonceAndAnExactCallback() throws Exception {

        mvc.perform(get("/api/auth/extension/start")).andExpect(status().isNotFound());
        mvc.perform(post("/api/auth/extension/exchange").contentType("application/json").content("{}"))
            .andExpect(status().isNotFound());
        var start = mvc.perform(get(GoogleOidcConfig.START)).andExpect(status().isFound()).andReturn();
        var redirect = UriComponentsBuilder.fromUriString(start.getResponse().getRedirectedUrl()).build();
        var query = redirect.getQueryParams();
        assertThat(redirect.getHost()).isEqualTo("accounts.google.com");
        assertThat(query.getFirst("response_type")).isEqualTo("code");
        assertThat(query.getFirst("client_id")).isEqualTo("test-client");
        assertThat(URLDecoder.decode(query.getFirst("scope"), StandardCharsets.UTF_8).split(" "))
            .containsExactlyInAnyOrder("openid", "email");
        assertThat(query.getFirst("code_challenge_method")).isEqualTo("S256");
        assertThat(query.getFirst("code_challenge")).isNotBlank();
        assertThat(query.getFirst("nonce")).isNotBlank();
        assertThat(query.getFirst("state")).isNotBlank();
        assertThat(query.getFirst("redirect_uri")).isEqualTo(
            FRONTEND + GoogleOidcConfig.CALLBACK);
        var session = (MockHttpSession) start.getRequest().getSession(false);

        mvc.perform(get(BACKEND_CALLBACK).session(session)
                .param("error", "access_denied").param("state", "wrong"))
            .andExpect(redirectedUrl(LOGIN_FAILURE));
    }

    @Test
    void rejectsInvalidIdTokensWithoutCreatingUsersOrIssuingACookie() throws Exception {
        long originalUsers = users.count();
        for (String code : new String[] { "wrong-nonce", "wrong-signature", "wrong-issuer" }) {
            var response = googleCallback(code, LOGIN_FAILURE);
            assertThat(response.getCookie("__Host-cloudhub-session")).isNull();
        }
        assertThat(users.count()).isEqualTo(originalUsers);
    }

    @Test
    void createsAnAccountOnFirstLoginWithoutLinkingByEmail() throws Exception {
        var oldUser = users.save(new User(UUID.randomUUID(), "signup@example.com", "{disabled}"));
        accounts.save(new CloudAccount(oldUser, ProviderType.GOOGLE, UUID.randomUUID().toString()));
        long originalUsers = users.count();
        long originalIdentities = identities.count();

        UUID firstUser = sessionUser(googleCallback("new-subject", LOGIN_SUCCESS));
        UUID returningUser = sessionUser(googleCallback("new-subject", LOGIN_SUCCESS));

        assertThat(firstUser).isNotEqualTo(oldUser.getId()).isEqualTo(returningUser);
        assertThat(users.count()).isEqualTo(originalUsers + 1);
        assertThat(identities.count()).isEqualTo(originalIdentities + 1);
        assertThat(accounts.findByUserId(firstUser)).isEmpty();
    }

    @Test
    void concurrentFirstLoginsShareOneAccountWithoutLeavingAnExtraUser() throws Exception {
        long originalUsers = users.count();
        long originalIdentities = identities.count();
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> sessionUser(googleCallback("parallel-subject", LOGIN_SUCCESS)));
            var second = executor.submit(() -> sessionUser(googleCallback("parallel-subject", LOGIN_SUCCESS)));
            assertThat(first.get(15, TimeUnit.SECONDS)).isEqualTo(second.get(15, TimeUnit.SECONDS));
        }
        assertThat(users.count()).isEqualTo(originalUsers + 1);
        assertThat(identities.count()).isEqualTo(originalIdentities + 1);
    }

    private UUID sessionUser(MockHttpServletResponse response) {
        var session = response.getCookie("__Host-cloudhub-session");
        assertThat(session).isNotNull();
        var token = sessions.refresh(session.getValue(), ClientType.WEB).orElseThrow();
        return UUID.fromString(tokens.decode(token.accessToken()).getSubject());
    }

    @Test
    void restoresWebSessionWithCsrfAndRevokesOnlyTheCurrentSession() throws Exception {
        var admin = users.save(new User(UUID.randomUUID(), "legacy-owner", "{disabled}"));
        identities.save(new OidcIdentity(
            new OidcIdentity.Key(GoogleOidcConfig.ISSUER, "approved-google-subject"), admin.getId()));
        var existingAccount = accounts.save(new CloudAccount(admin, ProviderType.GOOGLE, UUID.randomUUID().toString()));
        var response = googleCallback("valid-code", LOGIN_SUCCESS);
        Cookie session = response.getCookie("__Host-cloudhub-session");
        assertThat(session).isNotNull();
        assertThat(session.isHttpOnly()).isTrue();
        assertThat(session.getSecure()).isTrue();
        assertThat(session.getAttribute("SameSite")).isEqualTo("Lax");
        assertThat(sessions.refresh(session.getValue(), ClientType.EXTENSION)).isEmpty();
        var otherSession = sessions.open(admin.getId(), ClientType.WEB);

        mvc.perform(post("/api/auth/refresh").cookie(session)).andExpect(status().isForbidden());
        var csrf = mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andReturn().getResponse();
        var csrfBody = json.readTree(csrf.getContentAsString());
        Cookie csrfCookie = csrf.getCookie("__Host-cloudhub-csrf");
        var refresh = mvc.perform(post("/api/auth/refresh").cookie(session, csrfCookie)
                .header(csrfBody.get("headerName").asText(), csrfBody.get("token").asText()))
            .andExpect(status().isOk()).andReturn();
        String jwt = json.readTree(refresh.getResponse().getContentAsString()).get("accessToken").asText();
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + jwt))
            .andExpect(jsonPath("$.username").value(admin.getUsername()));
        mvc.perform(get("/api/accounts").header("Authorization", "Bearer " + jwt))
            .andExpect(jsonPath("$[?(@.id == '%s')]", existingAccount.getId()).isNotEmpty());

        mvc.perform(post("/api/auth/logout").cookie(session, csrfCookie)
                .header(csrfBody.get("headerName").asText(), csrfBody.get("token").asText()))
            .andExpect(status().isOk()).andExpect(header().string("Set-Cookie",
                org.hamcrest.Matchers.containsString("Max-Age=0")));
        mvc.perform(post("/api/auth/refresh").cookie(session, csrfCookie)
                .header(csrfBody.get("headerName").asText(), csrfBody.get("token").asText()))
            .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("SESSION_INVALID"));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + jwt)).andExpect(status().isOk());
        assertThat(sessions.refresh(otherSession.value(), ClientType.WEB)).isPresent();
    }

    @Test
    void acceptsConcurrentRefreshesAndRejectsIdleOrAbsoluteExpiry() throws Exception {
        var admin = users.save(new User(UUID.randomUUID(), "session-owner", "{disabled}"));
        var credential = sessions.open(admin.getId(), ClientType.WEB);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> sessions.refresh(credential.value(), ClientType.WEB));
            var second = executor.submit(() -> sessions.refresh(credential.value(), ClientType.WEB));
            assertThat(first.get(5, TimeUnit.SECONDS)).isPresent();
            assertThat(second.get(5, TimeUnit.SECONDS)).isPresent();
        }
        jdbc.update("update auth_sessions set idle_expires_at = CURRENT_TIMESTAMP where token_hash = ?",
            AuthSecrets.sha256(credential.value()));
        assertThat(sessions.refresh(credential.value(), ClientType.WEB)).isEmpty();
        var absolute = sessions.open(admin.getId(), ClientType.WEB);
        jdbc.update("update auth_sessions set expires_at = CURRENT_TIMESTAMP where token_hash = ?",
            AuthSecrets.sha256(absolute.value()));
        assertThat(sessions.refresh(absolute.value(), ClientType.WEB)).isEmpty();
    }

    @Test
    void consumesOnlyMatchingUnexpiredRequests() {
        var instant = Instant.parse("2026-01-01T00:00:00Z");
        var repository = new OidcLoginRequestRepository(Clock.fixed(instant, ZoneOffset.UTC));
        var authorization = OAuth2AuthorizationRequest.authorizationCode().authorizationUri("https://accounts.google.com")
            .clientId("client").state("expected").build();
        var request = new MockHttpServletRequest();
        var response = new MockHttpServletResponse();
        repository.saveAuthorizationRequest(authorization, request, response);
        request.setParameter("state", "incorrect");
        assertThat(repository.removeAuthorizationRequest(request, response)).isNull();
        request.setParameter("state", "expected");
        var expired = new OidcLoginRequestRepository(Clock.fixed(instant.plusSeconds(300), ZoneOffset.UTC));
        assertThat(expired.removeAuthorizationRequest(request, response)).isNull();
        assertThat(repository.removeAuthorizationRequest(request, response)).isEqualTo(authorization);
        assertThat(repository.removeAuthorizationRequest(request, response)).isNull();
    }

    private MockHttpServletResponse googleCallback(String code, String expectedRedirect) throws Exception {
        var start = mvc.perform(get(GoogleOidcConfig.START)).andExpect(status().isFound()).andReturn();
        var redirect = UriComponentsBuilder.fromUriString(start.getResponse().getRedirectedUrl()).build();
        String state = URLDecoder.decode(redirect.getQueryParams().getFirst("state"), StandardCharsets.UTF_8);
        var session = (MockHttpSession) start.getRequest().getSession(false);
        return mvc.perform(get(BACKEND_CALLBACK).session(session).param("state", state).param("code", code))
            .andExpect(redirectedUrl(expectedRedirect)).andReturn().getResponse();
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class SimulatedGoogle {
        @Bean
        JwtDecoderFactory<ClientRegistration> oidcJwtDecoderFactory() {
            var factory = new OidcIdTokenDecoderFactory();
            factory.setJwsAlgorithmResolver(client -> MacAlgorithm.HS256);
            return factory;
        }

        @Bean
        OAuth2AccessTokenResponseClient<OAuth2AuthorizationCodeGrantRequest> googleTokenEndpoint() {
            var parallelLogins = new CyclicBarrier(2);
            return grant -> {
                var exchange = grant.getAuthorizationExchange();
                var registration = grant.getClientRegistration();
                String code = exchange.getAuthorizationResponse().getCode();
                var expectedNonce = exchange.getAuthorizationRequest().getAdditionalParameters().get("nonce");
                String issuer = "wrong-issuer".equals(code) ? "https://oidc.example" : GoogleOidcConfig.ISSUER;
                String subject = switch (code) {
                    case "new-subject", "parallel-subject" -> code;
                    default -> "approved-google-subject";
                };
                if ("parallel-subject".equals(code)) {
                    try {
                        parallelLogins.await(5, TimeUnit.SECONDS);
                    } catch (InterruptedException failure) {
                        Thread.currentThread().interrupt();
                        throw new IllegalStateException(failure);
                    } catch (java.util.concurrent.BrokenBarrierException | java.util.concurrent.TimeoutException failure) {
                        throw new IllegalStateException(failure);
                    }
                }
                Object nonce = "wrong-nonce".equals(code) ? "wrong" : expectedNonce;
                var claims = new JWTClaimsSet.Builder().issuer(issuer).subject(subject)
                    .audience(registration.getClientId()).claim("nonce", nonce).claim("email", "signup@example.com")
                    .claim("email_verified", true).issueTime(Date.from(Instant.now()))
                    .expirationTime(Date.from(Instant.now().plusSeconds(60))).build();
                var jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
                String key = "wrong-signature".equals(code) ? "different-signing-secret-for-tests-only"
                    : registration.getClientSecret();
                try {
                    jwt.sign(new MACSigner(key.getBytes(StandardCharsets.UTF_8)));
                } catch (JOSEException failure) {
                    throw new IllegalStateException(failure);
                }
                return OAuth2AccessTokenResponse.withToken("simulated-google-access")
                    .tokenType(OAuth2AccessToken.TokenType.BEARER).scopes(Set.of("openid", "email"))
                    .expiresIn(60).additionalParameters(Map.of("id_token", jwt.serialize())).build();
            };
        }
    }
}
