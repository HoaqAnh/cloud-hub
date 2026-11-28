package com.cloudhub.auth.oidc;

import com.cloudhub.auth.session.AuthSessionService;
import com.cloudhub.auth.session.AuthSessionService.ClientType;
import com.cloudhub.auth.session.WebSessionCookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class GoogleLoginCompletion {
    private final AuthSessionService sessions;
    private final WebSessionCookie cookie;

    public GoogleLoginCompletion(AuthSessionService sessions, WebSessionCookie cookie) {
        this.sessions = sessions;
        this.cookie = cookie;
    }

    public void complete(UUID userId, HttpServletRequest request, HttpServletResponse response) throws IOException {
        var handshake = request.getSession(false);
        if (handshake != null) handshake.invalidate();
        sessions.revoke(cookie.read(request), ClientType.WEB);
        cookie.set(response, sessions.open(userId, ClientType.WEB));
        response.sendRedirect("/login?oidc=success");
    }
}
