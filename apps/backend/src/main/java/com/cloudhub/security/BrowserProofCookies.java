package com.cloudhub.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import org.springframework.web.util.WebUtils;

@Component
public class BrowserProofCookies {
    private final boolean secure;

    public BrowserProofCookies(@Value("${server.servlet.session.cookie.secure}") boolean secure) {
        this.secure = secure;
    }

    public String read(HttpServletRequest request, String purpose, String id) {
        var cookie = WebUtils.getCookie(request, name(purpose, id));
        String proof = cookie == null ? null : cookie.getValue();
        return AuthSecrets.isToken(proof) ? proof : null;
    }

    public void write(HttpServletResponse response, String purpose, String id, String proof, Duration maxAge) {
        var cookie = ResponseCookie.from(name(purpose, id), proof).httpOnly(true).secure(secure)
            .sameSite("Lax").path("/").maxAge(maxAge).build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    public void clear(HttpServletResponse response, String purpose, String id) {
        write(response, purpose, id, "", Duration.ZERO);
    }

    private String name(String purpose, String id) {
        return (secure ? "__Host-cloudhub-" : "cloudhub-") + purpose + "-" + id;
    }
}
