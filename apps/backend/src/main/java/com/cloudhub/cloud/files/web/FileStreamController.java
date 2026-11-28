package com.cloudhub.cloud.files.web;

import com.cloudhub.cloud.files.application.CloudFileService;
import com.cloudhub.cloud.files.application.FileStreamGrants;
import com.cloudhub.security.ApiIdentity;
import com.cloudhub.security.AuthSecrets;
import com.cloudhub.security.BrowserProofCookies;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.security.Principal;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

@RestController
class FileStreamController {
    private static final String STREAM_PATH = "/api/file-streams/";
    private static final String COOKIE_PURPOSE = "file-stream";

    private final CloudFileService files;
    private final FileStreamGrants grants;
    private final BrowserProofCookies cookies;

    FileStreamController(CloudFileService files, FileStreamGrants grants, BrowserProofCookies cookies) {
        this.files = files;
        this.grants = grants;
        this.cookies = cookies;
    }

    @PostMapping("/api/accounts/{accountId}/files/{fileId}/stream")
    Map<String, String> issue(@PathVariable UUID accountId, @PathVariable String fileId,
                              @RequestParam(defaultValue = "false") boolean inline,
                              @AuthenticationPrincipal Jwt token, Principal principal, HttpServletResponse response) {
        String proof = AuthSecrets.randomToken();
        String reference = grants.issue(ApiIdentity.userId(principal), accountId, fileId, inline,
            token.getExpiresAt(), proof);
        cookies.write(response, COOKIE_PURPOSE, reference, proof, FileStreamGrants.LIFETIME);
        return Map.of("url", STREAM_PATH + reference);
    }

    @GetMapping(STREAM_PATH + "{reference}")
    ResponseEntity<StreamingResponseBody> stream(@PathVariable String reference, HttpServletRequest request,
                                                 HttpServletResponse response) {
        response.setHeader("Referrer-Policy", "no-referrer");
        if (!AuthSecrets.isToken(reference)) throw FileStreamGrants.expired();
        String proof = cookies.read(request, COOKIE_PURPOSE, reference);
        if (proof == null) throw FileStreamGrants.expired();
        var grant = grants.consume(reference, proof);
        cookies.clear(response, COOKIE_PURPOSE, reference);
        var download = files.download(grant.userId(), grant.accountId(), grant.fileId());
        return CloudFileController.fileContent(download, grant.inlinePreview());
    }
}
