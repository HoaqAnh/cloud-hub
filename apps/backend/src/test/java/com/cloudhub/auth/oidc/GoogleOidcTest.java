package com.cloudhub.auth.oidc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudhub.auth.persistence.OidcIdentity;
import com.cloudhub.auth.persistence.OidcIdentityRepository;
import com.cloudhub.auth.persistence.UserRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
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

    @Test
    void startsGoogleCodeFlowWithPkceNonceAndAnExactCallback() throws Exception {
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
