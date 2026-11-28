package com.cloudhub.auth.extension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudhub.auth.persistence.User;
import com.cloudhub.auth.persistence.UserRepository;
import com.cloudhub.security.AuthSecrets;
import com.cloudhub.security.JwtTokens;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {
    "cloudhub.oidc.enabled=true", "cloudhub.oidc.client-id=test-client", "cloudhub.oidc.client-secret=test-secret",
    "cloudhub.extension.callback-urls=https://abcdefghijklmnopabcdefghijklmnop.chromiumapp.org/cloudhub/auth"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ExtensionAuthTest {
    private static final String CALLBACK = "https://abcdefghijklmnopabcdefghijklmnop.chromiumapp.org/cloudhub/auth";
    @Autowired MockMvc mvc;
    @Autowired ExtensionAuthService extension;
    @Autowired UserRepository users;
    @Autowired JwtTokens tokens;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;

    @Test
    void validatesTheExactCallbackAndKeepsClientPkceSeparateFromGoogle() throws Exception {
        String challenge = AuthSecrets.sha256(AuthSecrets.randomToken());
        mvc.perform(get(ExtensionAuthService.START).param("redirect_uri", CALLBACK + "/extra")
                .param("code_challenge", challenge).param("code_challenge_method", "S256"))
            .andExpect(status().isBadRequest());
        mvc.perform(get(ExtensionAuthService.START).param("redirect_uri", CALLBACK)
                .param("code_challenge", challenge).param("code_challenge_method", "plain"))
            .andExpect(status().isBadRequest());

        var start = mvc.perform(get(ExtensionAuthService.START).param("redirect_uri", CALLBACK)
                .param("code_challenge", challenge).param("code_challenge_method", "S256"))
            .andExpect(status().isFound()).andReturn();
        var redirect = UriComponentsBuilder.fromUriString(start.getResponse().getRedirectedUrl()).build();
        assertThat(redirect.getHost()).isEqualTo("accounts.google.com");
        assertThat(redirect.getQueryParams().getFirst("code_challenge")).isNotBlank().isNotEqualTo(challenge);
        var session = (MockHttpSession) start.getRequest().getSession(false);
        mvc.perform(get("/api/auth/oidc/google/callback").session(session)
                .param("error", "access_denied")
                .param("state", URLDecoder.decode(redirect.getQueryParams().getFirst("state"), StandardCharsets.UTF_8)))
            .andExpect(status().isBadRequest());
    }

    @Test
    void exchangesOnlyOnceWithTheMatchingVerifierAndRevokesTheExtensionSession() throws Exception {
        var admin = users.save(new User(UUID.randomUUID(), "extension-owner", "{disabled}"));
        String verifier = AuthSecrets.randomToken();
        var target = extension.target(CALLBACK, AuthSecrets.sha256(verifier), "S256");
        var redirect = UriComponentsBuilder.fromUriString(extension.complete(admin.getId(), target)).build();
        assertThat(redirect.getQueryParams().keySet()).containsExactly("code");
        String code = redirect.getQueryParams().getFirst("code");

        mvc.perform(postJson("exchange", Map.of("code", code, "codeVerifier", AuthSecrets.randomToken())))
            .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_EXCHANGE"));
        var exchange = mvc.perform(postJson("exchange", Map.of("code", code, "codeVerifier", verifier)))
            .andExpect(status().isOk()).andReturn();
        var grant = json.readTree(exchange.getResponse().getContentAsString());
        assertThat(tokens.decode(grant.get("accessToken").asText()).getSubject()).isEqualTo(admin.getId().toString());
        String sessionKey = grant.get("sessionKey").asText();
        mvc.perform(postJson("exchange", Map.of("code", code, "codeVerifier", verifier)))
            .andExpect(status().isUnauthorized());
        mvc.perform(postJson("refresh", Map.of("sessionKey", sessionKey)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").isString());
        mvc.perform(postJson("logout", Map.of("sessionKey", sessionKey))).andExpect(status().isNoContent());
        mvc.perform(postJson("refresh", Map.of("sessionKey", sessionKey)))
            .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("SESSION_INVALID"));

        String expired = UriComponentsBuilder.fromUriString(extension.complete(admin.getId(), target))
            .build().getQueryParams().getFirst("code");
        jdbc.update("update extension_exchange_codes set expires_at = CURRENT_TIMESTAMP where code_hash = ?",
            AuthSecrets.sha256(expired));
        mvc.perform(postJson("exchange", Map.of("code", expired, "codeVerifier", verifier)))
            .andExpect(status().isUnauthorized());
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder postJson(
        String path, Map<String, String> body) {
        return post("/api/auth/extension/" + path).contentType("application/json")
            .content(json.writeValueAsString(body));
    }
}
