package com.cloudhub.auth.extension;

import com.cloudhub.auth.session.AuthSessionService;
import com.cloudhub.auth.session.AuthSessionService.ClientType;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth/extension")
class ExtensionAuthController {
    private final ExtensionAuthService extension;
    private final AuthSessionService sessions;

    ExtensionAuthController(ExtensionAuthService extension, AuthSessionService sessions) {
        this.extension = extension;
        this.sessions = sessions;
    }

    @PostMapping("/exchange")
    ResponseEntity<?> exchange(@RequestBody ExchangeRequest request) {
        var grant = extension.exchange(request.code(), request.codeVerifier());
        return grant == null ? unauthorized("INVALID_EXCHANGE", "Invalid or expired extension exchange")
            : ResponseEntity.ok(grant);
    }

    @PostMapping("/refresh")
    ResponseEntity<?> refresh(@RequestBody SessionRequest request) {
        extension.requireEnabled();
        var token = sessions.refresh(request.sessionKey(), ClientType.EXTENSION);
        return token.isPresent() ? ResponseEntity.ok(token.get())
            : unauthorized("SESSION_INVALID", "CloudHub session is unavailable");
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(@RequestBody SessionRequest request) {
        extension.requireEnabled();
        sessions.revoke(request.sessionKey(), ClientType.EXTENSION);
        return ResponseEntity.noContent().build();
    }

    private static ResponseEntity<?> unauthorized(String code, String message) {
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, message);
        problem.setProperty("code", code);
        return ResponseEntity.of(problem).build();
    }

    record ExchangeRequest(String code, String codeVerifier) {}
    record SessionRequest(String sessionKey) {}
}
