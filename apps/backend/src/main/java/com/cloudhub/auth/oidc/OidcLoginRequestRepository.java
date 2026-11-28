package com.cloudhub.auth.oidc;

import com.cloudhub.auth.extension.ExtensionAuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.Serializable;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.springframework.security.oauth2.client.web.AuthorizationRequestRepository;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.endpoint.OAuth2ParameterNames;
import org.springframework.web.util.WebUtils;

final class OidcLoginRequestRepository implements AuthorizationRequestRepository<OAuth2AuthorizationRequest> {
    private static final String KEY = OidcLoginRequestRepository.class.getName();
    private final Clock clock;

    OidcLoginRequestRepository(Clock clock) {
        this.clock = clock;
    }

    @Override
    public OAuth2AuthorizationRequest loadAuthorizationRequest(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session == null || !(session.getAttribute(KEY) instanceof Pending pending)
            || !pending.expiresAt().isAfter(clock.instant())
            || !pending.authorization().getState().equals(request.getParameter(OAuth2ParameterNames.STATE))) {
            return null;
        }
        return pending.authorization();
    }

    @Override
    public void saveAuthorizationRequest(OAuth2AuthorizationRequest authorization,
                                         HttpServletRequest request, HttpServletResponse response) {
        if (authorization == null) {
            removeAuthorizationRequest(request, response);
            return;
        }
        request.getSession().setAttribute(KEY,
            new Pending(authorization, clock.instant().plus(Duration.ofMinutes(5))));
    }

    @Override
    public OAuth2AuthorizationRequest removeAuthorizationRequest(HttpServletRequest request,
                                                                   HttpServletResponse response) {
        var session = request.getSession(false);
        if (session == null) return null;
        synchronized (WebUtils.getSessionMutex(session)) {
            var authorization = loadAuthorizationRequest(request);
            if (authorization != null) {
                session.removeAttribute(KEY);
                var target = authorization.getAttribute(ExtensionAuthService.TARGET_ATTRIBUTE);
                if (target != null) request.setAttribute(ExtensionAuthService.TARGET_ATTRIBUTE, target);
            }
            return authorization;
        }
    }

    private record Pending(OAuth2AuthorizationRequest authorization, Instant expiresAt) implements Serializable {}
}
