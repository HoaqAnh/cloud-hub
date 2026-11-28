package com.cloudhub.auth.session;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import org.springframework.web.util.WebUtils;

@Component
public class WebSessionCookie {
    private final String name;
    private final boolean secure;

    public WebSessionCookie(@Value("${server.servlet.session.cookie.secure}") boolean secure) {
        this.secure = secure;
        name = secure ? "__Host-cloudhub-session" : "cloudhub-session";
    }

    public String read(HttpServletRequest request) {
        var cookie = WebUtils.getCookie(request, name);
        return cookie == null ? null : cookie.getValue();
    }

    public void set(HttpServletResponse response, AuthSessionService.Credential credential) {
        write(response, credential.value(), credential.maxAge());
    }

    public void clear(HttpServletResponse response) {
        write(response, "", Duration.ZERO);
    }

    private void write(HttpServletResponse response, String value, Duration maxAge) {
        var cookie = ResponseCookie.from(name, value).httpOnly(true).secure(secure)
            .path("/").sameSite("Lax").maxAge(maxAge).build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
