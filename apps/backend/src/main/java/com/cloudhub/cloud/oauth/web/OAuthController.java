package com.cloudhub.cloud.oauth.web;

import com.cloudhub.cloud.oauth.application.OAuthService;
import com.cloudhub.provider.ProviderType;
import com.cloudhub.security.ApiIdentity;
import com.cloudhub.security.AuthSecrets;
import com.cloudhub.security.BrowserProofCookies;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.security.Principal;
import java.util.Locale;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/oauth")
public class OAuthController {
    private static final String COOKIE_PURPOSE = "storage-oauth";
    private final OAuthService oauth;
    private final BrowserProofCookies cookies;

    public OAuthController(OAuthService oauth, BrowserProofCookies cookies) {
        this.oauth = oauth;
        this.cookies = cookies;
    }

    @PostMapping("/{provider:google|dropbox|onedrive}/start")
    public Map<String, URI> start(@PathVariable String provider, Principal principal, HttpServletResponse response) {
        String proof = AuthSecrets.randomToken();
        var start = oauth.start(ApiIdentity.userId(principal), providerType(provider), proof);
        cookies.write(response, COOKIE_PURPOSE, start.state(), proof, OAuthService.STATE_LIFETIME);
        return Map.of("authorizationUrl", start.authorizationUrl());
    }

    @GetMapping("/{provider:google|dropbox|onedrive}/callback")
    public void callback(@PathVariable String provider, @RequestParam(required = false) String code,
                         @RequestParam(required = false) String error, @RequestParam String state,
                         HttpServletRequest request, HttpServletResponse response) throws IOException {
        response.setHeader("Referrer-Policy", "no-referrer");
        if (!AuthSecrets.isToken(state)) throw invalidState();
        String proof = cookies.read(request, COOKIE_PURPOSE, state);
        if (proof == null) throw invalidState();
        var completion = oauth.complete(providerType(provider), error == null ? code : null, state, proof);
        cookies.clear(response, COOKIE_PURPOSE, state);
        String path = completion.linked() ? "/dashboard" : "/dashboard?oauth=cancelled";
        response.sendRedirect(completion.callbackUri().resolve(path).toASCIIString());
    }

    private static IllegalArgumentException invalidState() {
        return new IllegalArgumentException("Invalid or expired OAuth state");
    }

    private static ProviderType providerType(String provider) {
        return ProviderType.valueOf(provider.toUpperCase(Locale.ROOT));
    }
}
