package com.cloudhub.auth.oidc;

import com.cloudhub.auth.web.AuthController;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class GoogleLoginCompletion {
    public void complete(UUID userId, HttpServletRequest request, HttpServletResponse response) throws IOException {
        var session = request.getSession();
        request.changeSessionId();
        session.setAttribute(AuthController.LEGACY_SESSION_USER, userId.toString());
        response.sendRedirect("/login?oidc=success");
    }
}
