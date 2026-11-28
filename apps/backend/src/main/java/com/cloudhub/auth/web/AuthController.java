package com.cloudhub.auth.web;

import com.cloudhub.auth.application.AuthService;
import com.cloudhub.auth.session.AuthSessionService;
import com.cloudhub.auth.session.AuthSessionService.ClientType;
import com.cloudhub.auth.session.WebSessionCookie;
import com.cloudhub.security.ApiIdentity;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.net.URI;
import java.security.Principal;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    private final AuthSessionService sessions;
    private final WebSessionCookie cookie;

    public AuthController(AuthService auth, AuthSessionService sessions, WebSessionCookie cookie) {
        this.auth = auth;
        this.sessions = sessions;
        this.cookie = cookie;
    }

    @GetMapping("/oidc/google")
    public ResponseEntity<Void> googleSignInUnavailable() {
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create("/login?oidc=unavailable")).build();
    }

    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken token) {
        return Map.of("headerName", token.getHeaderName(), "token", token.getToken());
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(HttpServletRequest request) {
        var token = sessions.refresh(cookie.read(request), ClientType.WEB);
        if (token.isPresent()) return ResponseEntity.ok(token.get());
        // A concurrent login can set a new cookie while this request is in flight.
        var detail = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "CloudHub session is unavailable");
        detail.setProperty("code", "SESSION_INVALID");
        return ResponseEntity.of(detail).build();
    }

    @PostMapping("/logout")
    public Map<String, Boolean> logout(HttpServletRequest request, HttpServletResponse response) {
        sessions.revoke(cookie.read(request), ClientType.WEB);
        cookie.clear(response);
        return Map.of("authenticated", false);
    }

    @GetMapping("/me")
    public Map<String, Object> me(Principal principal) {
        return auth.findIdentity(ApiIdentity.userId(principal))
            .map(user -> Map.<String, Object>of("authenticated", true, "username", user.username()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }
}
