package com.cloudhub.auth.oidc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudhub.auth.persistence.OidcIdentity;
import com.cloudhub.auth.persistence.OidcIdentityRepository;
import com.cloudhub.auth.persistence.UserRepository;
import com.cloudhub.auth.session.AuthSessionService;
import com.cloudhub.auth.session.AuthSessionService.ClientType;
import com.cloudhub.security.AuthSecrets;
import jakarta.servlet.http.Cookie;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.util.UriComponentsBuilder;

@SpringBootTest(properties = {
    "cloudhub.oidc.enabled=true", "cloudhub.oidc.client-id=test-client", "cloudhub.oidc.client-secret=test-secret"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class GoogleOidcTest {
    @Autowired MockMvc mvc;
    @Autowired OidcIdentityRepository identities;
    @Autowired UserRepository users;
    @Autowired GoogleLoginCompletion completion;
    @Autowired AuthSessionService sessions;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;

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
        assertThat(query.getFirst("scope")).isEqualTo("openid");
        assertThat(query.getFirst("code_challenge_method")).isEqualTo("S256");
        assertThat(query.getFirst("code_challenge")).isNotBlank();
        assertThat(query.getFirst("nonce")).isNotBlank();
        assertThat(query.getFirst("state")).isNotBlank();
        assertThat(query.getFirst("redirect_uri")).isEqualTo(
            "http://localhost:5173/api/auth/oidc/google/callback");
        var session = (MockHttpSession) start.getRequest().getSession(false);

        mvc.perform(get(GoogleOidcConfig.CALLBACK).session(session)
                .param("error", "access_denied").param("state", "wrong"))
            .andExpect(redirectedUrl("/login?oidc=failed"));
    }

    @Test
    void usesOnlyApprovedSubjectMappingsToExistingUuids() {
        var oldAdmin = users.findByUsername("admin").orElseThrow();
        var key = new OidcIdentity.Key(GoogleOidcConfig.ISSUER, "verified-google-subject");
        identities.save(new OidcIdentity(key, oldAdmin.getId()));
        assertThat(identities.findById(key).orElseThrow().getUserId()).isEqualTo(oldAdmin.getId());
        assertThat(identities.findById(new OidcIdentity.Key(GoogleOidcConfig.ISSUER, oldAdmin.getUsername()))).isEmpty();
    }

    @Test
    void restoresWebSessionWithCsrfAndRevokesOnlyTheCurrentSession() throws Exception {
        var admin = users.findByUsername("admin").orElseThrow();
        var response = new MockHttpServletResponse();
        completion.complete(admin.getId(), new MockHttpServletRequest(), response);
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
        var admin = users.findByUsername("admin").orElseThrow();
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
}
