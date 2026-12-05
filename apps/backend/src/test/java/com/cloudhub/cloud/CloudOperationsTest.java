package com.cloudhub.cloud;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudhub.auth.persistence.User;
import com.cloudhub.auth.persistence.UserRepository;
import com.cloudhub.cloud.account.application.AccessTokenService;
import com.cloudhub.cloud.account.persistence.CloudAccount;
import com.cloudhub.cloud.account.persistence.CloudAccountRepository;
import com.cloudhub.cloud.oauth.persistence.OAuthStateRepository;
import com.cloudhub.cloud.transfer.persistence.PendingMove;
import com.cloudhub.cloud.transfer.persistence.PendingMoveRepository;
import com.cloudhub.provider.AccountInfo;
import com.cloudhub.provider.DownloadStream;
import com.cloudhub.provider.Page;
import com.cloudhub.provider.GoogleApiException;
import com.cloudhub.provider.google.GoogleDriveProvider;
import com.cloudhub.provider.ProviderType;
import com.cloudhub.provider.ProviderRegistry;
import com.cloudhub.provider.dropbox.DropboxProvider;
import com.cloudhub.provider.onedrive.OneDriveProvider;
import jakarta.servlet.http.Cookie;
import java.util.Locale;
import com.cloudhub.provider.TokenSet;
import com.cloudhub.security.AuthSecrets;
import com.cloudhub.security.JwtTokens;
import com.cloudhub.security.TokenCipher;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {
    "google.client-id=test-google", "google.client-secret=test-google-secret",
    "dropbox.client-id=test-dropbox",
    "onedrive.client-id=test-onedrive", "onedrive.client-secret=test-onedrive-secret",
    "google.redirect-uri=https://google.cloudhub.test/api/oauth/google/callback",
    "dropbox.redirect-uri=https://dropbox.cloudhub.test/api/oauth/dropbox/callback",
    "onedrive.redirect-uri=https://onedrive.cloudhub.test/api/oauth/onedrive/callback"
})
@ActiveProfiles("test")
@AutoConfigureMockMvc
class CloudOperationsTest {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired CloudAccountRepository accounts;
    @Autowired OAuthStateRepository states;
    @Autowired ProviderRegistry providers;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired AccessTokenService tokens;
    @Autowired TokenCipher cipher;
    @Autowired JwtTokens jwt;
    @Autowired PendingMoveRepository moves;
    @MockitoSpyBean GoogleDriveProvider google;
    @MockitoSpyBean DropboxProvider dropbox;
    @MockitoSpyBean OneDriveProvider onedrive;

    @Test
    void requiresBearerOnPrivateRoutesAndDisablesPasswordLogin() throws Exception {
        User oldAdmin = user();
        var legacySession = new MockHttpSession();
        legacySession.setAttribute("CLOUDHUB_USER", oldAdmin.getId().toString());
        mvc.perform(get("/api/accounts")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/accounts").session(legacySession)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").session(legacySession)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/oauth/google/start")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType("application/json")
                .content("{\"username\":\"admin\",\"password\":\"obsolete\"}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").header("Authorization", bearer(oldAdmin)))
            .andExpect(status().isNotFound());
        mvc.perform(get("/api/accounts").header("Authorization", bearer(oldAdmin))).andExpect(status().isOk());
    }

    @ParameterizedTest
    @EnumSource(ProviderType.class)
    void relinksTheSameCloudAccountFromTheStartingBrowser(ProviderType provider) throws Exception {
        User owner = user();
        var source = new CloudAccount(owner, provider, UUID.randomUUID().toString());
        source.setTokens(cipher.encrypt("previous"), cipher.encrypt("existing-refresh"), Instant.now().plusSeconds(3600));
        source = accounts.save(source);

        var start = startConnection(owner, provider);
        var adapter = providers.get(provider);
        var pending = states.findById(start.state()).orElseThrow();
        String verifier = cipher.decrypt(pending.getCodeVerifierEnc());
        assertThat(start.challenge()).isEqualTo(adapter.createCodeChallenge(verifier));
        assertThat(pending.getUser().getId()).isEqualTo(owner.getId());
        doReturn(new TokenSet("access", null, Instant.now().plusSeconds(3600)))
            .when(adapter).exchangeCode("fake-code", verifier);
        doReturn(new AccountInfo(source.getExternalAccountId(), "updated", "", ""))
            .when(adapter).getAccountInfo("access");

        mvc.perform(callback(provider, start.state())).andExpect(status().isBadRequest());
        var foreignCookie = new Cookie(start.cookie().getName(), AuthSecrets.randomToken());
        mvc.perform(callback(provider, start.state()).cookie(foreignCookie)).andExpect(status().isBadRequest());
        var wrongProvider = provider == ProviderType.GOOGLE ? ProviderType.DROPBOX : ProviderType.GOOGLE;
        mvc.perform(callback(wrongProvider, start.state()).cookie(start.cookie())).andExpect(status().isBadRequest());
        mvc.perform(callback(provider, start.state()).cookie(start.cookie()))
            .andExpect(status().isFound()).andExpect(header().string("Location",
                "https://" + provider.name().toLowerCase(Locale.ROOT) + ".cloudhub.test/dashboard"));
        mvc.perform(callback(provider, start.state()).cookie(start.cookie())).andExpect(status().isBadRequest());

        var updated = accounts.findById(source.getId()).orElseThrow();
        assertThat(updated.getUser().getId()).isEqualTo(owner.getId());
        assertThat(updated.getDisplayName()).isEqualTo("updated");
        assertThat(cipher.decrypt(updated.getRefreshTokenEnc())).isEqualTo("existing-refresh");
        verify(adapter).exchangeCode("fake-code", verifier);
    }

    @Test
    void returnsCancelledStorageCallbacksToTheFrontendOrigin() throws Exception {
        var start = startConnection(user(), ProviderType.GOOGLE);
        mvc.perform(get("http://127.0.0.1:8080/api/oauth/google/callback")
                .cookie(start.cookie()).param("state", start.state()).param("error", "access_denied"))
            .andExpect(status().isFound())
            .andExpect(header().string("Location", "https://google.cloudhub.test/dashboard?oauth=cancelled"));
        mvc.perform(callback(ProviderType.GOOGLE, start.state()).cookie(start.cookie()))
            .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsExpiredStorageCallbacksAndRefusesToRelinkAnotherUsersAccount() throws Exception {
        var start = startConnection(user(), ProviderType.GOOGLE);
        jdbc.update("update oauth_states set expires_at = CURRENT_TIMESTAMP where state = ?", start.state());
        mvc.perform(callback(ProviderType.GOOGLE, start.state()).cookie(start.cookie()))
            .andExpect(status().isBadRequest());

        var owned = account(user(), "original", "refresh", Instant.now().plusSeconds(3600));
        var foreign = startConnection(user(), ProviderType.GOOGLE);
        var verifier = cipher.decrypt(states.findById(foreign.state()).orElseThrow().getCodeVerifierEnc());
        doReturn(new TokenSet("foreign", "foreign-refresh", Instant.now().plusSeconds(3600)))
            .when(google).exchangeCode("fake-code", verifier);
        doReturn(new AccountInfo(owned.getExternalAccountId(), "invalid", "", ""))
            .when(google).getAccountInfo("foreign");
        mvc.perform(callback(ProviderType.GOOGLE, foreign.state()).cookie(foreign.cookie()))
            .andExpect(status().isBadRequest());
        assertThat(cipher.decrypt(accounts.findById(owned.getId()).orElseThrow().getAccessTokenEnc()))
            .isEqualTo("original");
    }

    private StorageStart startConnection(User owner, ProviderType provider) throws Exception {
        var start = mvc.perform(post("/api/oauth/{provider}/start", provider.name().toLowerCase(Locale.ROOT))
                .header("Authorization", bearer(owner)))
            .andExpect(status().isOk()).andReturn().getResponse();
        var url = json.readTree(start.getContentAsString()).get("authorizationUrl").asText();
        var params = UriComponentsBuilder.fromUriString(url).build().getQueryParams();
        String state = params.getFirst("state");
        assertThat(params.getFirst("code_challenge_method")).isEqualTo("S256");
        return new StorageStart(state, params.getFirst("code_challenge"),
            start.getCookie("__Host-cloudhub-storage-oauth-" + state));
    }

    private static org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder callback(
        ProviderType provider, String state) {
        return get("http://127.0.0.1:8080/api/oauth/{provider}/callback", provider.name().toLowerCase(Locale.ROOT))
            .param("code", "fake-code").param("state", state);
    }

    private record StorageStart(String state, String challenge, Cookie cookie) {}

    @Test
    void preservesAccountAndSearchResponseShapes() throws Exception {
        User owner = user();
        CloudAccount source = account(owner, "search-access", null, Instant.now().plusSeconds(3600));
        var bearer = bearer(owner);
        var row = new com.cloudhub.provider.FileItem("file", source.getId().toString(), ProviderType.GOOGLE,
            "report.pdf", "FILE", "application/pdf", 0L, null, "parent", false, null, false, "thumbnail-link", true);
        doReturn(new Page<>(List.of(row), null)).when(google)
            .listRoot("search-access", null, null, source.getId().toString(), "all", "name");
        doReturn(new Page<>(List.of(), null)).when(google)
            .search("search-access", "report", null, null, source.getId().toString(), "all", "name");

        mvc.perform(get("/api/accounts").header("Authorization", bearer))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value(source.getId().toString()))
            .andExpect(jsonPath("$[0].provider").value("GOOGLE"))
            .andExpect(jsonPath("$[0].displayName").value("Google Drive"))
            .andExpect(jsonPath("$[0].email").value(""))
            .andExpect(jsonPath("$[0].capabilities.download").value(true));
        mvc.perform(get("/api/accounts/{id}/files", source.getId()).header("Authorization", bearer))
            .andExpect(status().isOk()).andExpect(jsonPath("$.nextPageToken").value(""))
            .andExpect(jsonPath("$.items[0].size").value(0))
            .andExpect(jsonPath("$.items[0].iconKind").value("pdf"))
            .andExpect(jsonPath("$.items[0].hasThumbnail").value(true))
            .andExpect(jsonPath("$.items[0].previewable").value(true))
            .andExpect(jsonPath("$.items[0].shortcut").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.items[0].modifiedAt").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.items[0].thumbnailUrl").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.items[0].parentId").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.items[0].provider").doesNotHaveJsonPath())
            .andExpect(jsonPath("$.items[0].accountId").doesNotHaveJsonPath());
        mvc.perform(get("/api/search").param("q", "report").param("accountId", source.getId().toString())
                .header("Authorization", bearer))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items").isEmpty())
            .andExpect(jsonPath("$.nextPageToken").value(""));
        mvc.perform(get("/api/search").param("q", "report").param("providers", "google").header("Authorization", bearer))
            .andExpect(status().isOk()).andExpect(jsonPath("$.q").value("report"))
            .andExpect(jsonPath("$.groups[0].accountName").value("GOOGLE"))
            .andExpect(jsonPath("$.groups[0].status").value("ok"))
            .andExpect(jsonPath("$.groups[0].nextPageToken").value(""))
            .andExpect(jsonPath("$.groups[0].error").doesNotHaveJsonPath());
    }

    @Test
    void streamsDownloadAndThumbnailWithExistingHeaders() throws Exception {
        User owner = user();
        CloudAccount source = account(owner, "stream-access", null, Instant.now().plusSeconds(3600));
        var bearer = bearer(owner);
        byte[] bytes = "file content".getBytes(StandardCharsets.UTF_8);
        doReturn(new DownloadStream(new ByteArrayInputStream(bytes), bytes.length, "text/plain", "tệp gốc.txt"))
            .when(google).download("stream-access", "file");
        doReturn(new DownloadStream(new ByteArrayInputStream(bytes), -1, "image/png", "thumbnail.png"))
            .when(google).thumbnail("stream-access", "file");

        var download = mvc.perform(get("/api/accounts/{id}/files/file/content", source.getId())
                .param("disposition", "inline").header("Authorization", bearer))
            .andExpect(request().asyncStarted()).andReturn();
        mvc.perform(asyncDispatch(download)).andExpect(status().isOk())
            .andExpect(header().string("Content-Disposition", "inline; filename*=UTF-8''t%E1%BB%87p%20g%E1%BB%91c.txt"))
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(header().string("Content-Length", Integer.toString(bytes.length)))
            .andExpect(content().contentType("text/plain")).andExpect(content().bytes(bytes));

        var thumbnail = mvc.perform(get("/api/accounts/{id}/files/file/thumbnail", source.getId()).header("Authorization", bearer))
            .andExpect(request().asyncStarted()).andReturn();
        mvc.perform(asyncDispatch(thumbnail)).andExpect(status().isOk())
            .andExpect(header().string("Cache-Control", "no-store"))
            .andExpect(header().doesNotExist("Content-Length"))
            .andExpect(content().contentType("image/png")).andExpect(content().bytes(bytes));
    }

    @Test
    void streamsSingleUseFileGrantsOnlyForTheStartingBrowser() throws Exception {
        User owner = user();
        CloudAccount source = account(owner, "grant-access", null, Instant.now().plusSeconds(3600));
        String issue = "/api/accounts/{account}/files/file/stream";
        mvc.perform(post(issue, source.getId())).andExpect(status().isUnauthorized());
        mvc.perform(post(issue, source.getId()).header("Authorization", bearer(user()))).andExpect(status().isNotFound());
        mvc.perform(get("/api/accounts/{account}/files/file/thumbnail", source.getId())
                .header("Authorization", bearer(user())))
            .andExpect(status().isBadRequest());

        var grant = issueStream(owner, source, true);
        assertThat(grant.url()).matches("/api/file-streams/[A-Za-z0-9_-]{43}");
        assertThat(grant.cookie().isHttpOnly()).isTrue();
        mvc.perform(get(grant.url())).andExpect(status().isGone());
        mvc.perform(get(grant.url()).cookie(new Cookie(grant.cookie().getName(), AuthSecrets.randomToken())))
            .andExpect(status().isGone());
        byte[] bytes = "%PDF-1.5".getBytes(StandardCharsets.UTF_8);
        doReturn(new DownloadStream(new ByteArrayInputStream(bytes), bytes.length, "application/pdf", "report.pdf"))
            .when(google).download("grant-access", "file");

        var stream = mvc.perform(get(grant.url()).cookie(grant.cookie()))
            .andExpect(request().asyncStarted()).andReturn();
        mvc.perform(asyncDispatch(stream)).andExpect(status().isOk())
            .andExpect(header().string("Content-Disposition", "inline; filename*=UTF-8''report.pdf"))
            .andExpect(header().string("Cache-Control", "no-store"))
            .andExpect(content().bytes(bytes));
        mvc.perform(get(grant.url()).cookie(grant.cookie())).andExpect(status().isGone());
        verify(google).download("grant-access", "file");
    }

    @Test
    void rejectsAnExpiredFileGrantBeforeRequestingProviderContent() throws Exception {
        User owner = user();
        CloudAccount source = account(owner, "expiry-access", null, Instant.now().plusSeconds(3600));
        var grant = issueStream(owner, source, false);
        String reference = grant.url().substring(grant.url().lastIndexOf('/') + 1);
        jdbc.update("update file_stream_grants set expires_at = CURRENT_TIMESTAMP where reference = ?", reference);
        mvc.perform(get(grant.url()).cookie(grant.cookie())).andExpect(status().isGone());
        verify(google, times(0)).download("expiry-access", "file");
    }

    private StreamStart issueStream(User owner, CloudAccount account, boolean inline) throws Exception {
        var response = mvc.perform(post("/api/accounts/{account}/files/file/stream", account.getId())
                .param("inline", Boolean.toString(inline)).header("Authorization", bearer(owner)))
            .andExpect(status().isOk()).andReturn().getResponse();
        return new StreamStart(json.readTree(response.getContentAsString()).get("url").asText(),
            response.getCookies()[0]);
    }

    private record StreamStart(String url, Cookie cookie) {}

    @Test
    void rejectsIncompleteTransferRequestsWithTheExistingError() throws Exception {
        mvc.perform(post("/api/transfers").header("Authorization", bearer(user())).contentType("application/json")
                .content("{}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("INVALID_REQUEST"))
            .andExpect(jsonPath("$.detail").value("Source and destination account/file are required"));
    }

    @Test
    void concurrentRefreshUsesFreshTokenAndPreservesRefreshToken() throws Exception {
        CloudAccount account = account(user(), "before-refresh", "shared-refresh", Instant.now().minusSeconds(5));
        doReturn(new TokenSet("new-access", null, Instant.now().plusSeconds(3600)))
            .when(google).refresh("shared-refresh");
        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> tokens.accessToken(account.getId()));
            var second = executor.submit(() -> tokens.accessToken(account.getId()));
            assertThat(first.get(5, TimeUnit.SECONDS)).isEqualTo("new-access");
            assertThat(second.get(5, TimeUnit.SECONDS)).isEqualTo("new-access");
        }
        assertThat(tokens.accessToken(account.getId())).isEqualTo("new-access");
        verify(google, times(1)).refresh("shared-refresh");
        assertThat(cipher.decrypt(accounts.findById(account.getId()).orElseThrow().getRefreshTokenEnc()))
            .isEqualTo("shared-refresh");
    }

    @Test
    void terminalRefreshFailurePersistsReconnectStatus() {
        CloudAccount account = account(user(), "expired-access", "revoked-refresh", Instant.now().minusSeconds(5));
        doThrow(new GoogleApiException(400, "Invalid grant")).when(google).refresh("revoked-refresh");
        assertThatThrownBy(() -> tokens.accessToken(account.getId()))
            .isInstanceOf(GoogleApiException.class).hasMessage("Account needs reconnect");
        assertThat(accounts.findById(account.getId()).orElseThrow().getStatus()).isEqualTo("NEEDS_RECONNECT");
    }

    @Test
    void moveRetryChecksOwnershipAndReplaysOnlyTheSourceStep() throws Exception {
        User owner = user();
        CloudAccount source = account(owner, "source-access", null, Instant.now().plusSeconds(3600));
        UUID id = moves.save(new PendingMove(owner.getId(), source.getId(), "source-file")).id();
        org.mockito.Mockito.doNothing().when(google).trash("source-access", "source-file");

        String route = "/api/transfers/{retryId}/retry-source";
        mvc.perform(post(route, id).header("Authorization", bearer(user()))).andExpect(status().isNotFound());
        var bearer = bearer(owner);
        mvc.perform(post(route, id).header("Authorization", bearer))
            .andExpect(status().isOk()).andExpect(jsonPath("$.moved").value(true));
        mvc.perform(post(route, id).header("Authorization", bearer)).andExpect(status().isOk());
        verify(google).trash("source-access", "source-file");
    }

    private String bearer(User user) {
        return "Bearer " + jwt.issue(user.getId()).getTokenValue();
    }

    private User user() {
        UUID id = UUID.randomUUID();
        return users.save(new User(id, id.toString(), "unused"));
    }

    private CloudAccount account(User user, String access, String refresh, Instant expires) {
        CloudAccount account = new CloudAccount(user, ProviderType.GOOGLE, UUID.randomUUID().toString());
        account.setTokens(cipher.encrypt(access), cipher.encrypt(refresh), expires);
        return accounts.save(account);
    }
}
