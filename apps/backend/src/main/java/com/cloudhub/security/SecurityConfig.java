package com.cloudhub.security;

import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.web.BearerTokenAuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;

@Configuration
@EnableScheduling
public class SecurityConfig {

    @Bean
    @Order(2)
    SecurityFilterChain securityFilterChain(HttpSecurity http, JwtTokens tokens,
        @Value("${server.servlet.session.cookie.secure}") boolean secureCookies) throws Exception {
        var path = PathPatternRequestMatcher.withDefaults();
        var csrfTokens = new CookieCsrfTokenRepository();
        csrfTokens.setCookieName(secureCookies ? "__Host-cloudhub-csrf" : "cloudhub-csrf");
        csrfTokens.setCookieCustomizer(cookie -> cookie.path("/").httpOnly(true)
            .secure(secureCookies).sameSite("Strict"));
        http
            .requestCache(cache -> cache.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.csrfTokenRepository(csrfTokens).requireCsrfProtectionMatcher(
                new OrRequestMatcher(
                    path.matcher(HttpMethod.POST, "/api/auth/refresh"), path.matcher(HttpMethod.POST, "/api/auth/logout"))))
            .authorizeHttpRequests(auth -> auth
                .dispatcherTypeMatchers(DispatcherType.ERROR, DispatcherType.ASYNC).permitAll()
                .requestMatchers(HttpMethod.GET, "/", "/index.html", "/login", "/dashboard", "/explorer",
                    "/assets/**", "/favicon.svg", "/icons.svg").permitAll()
                .requestMatchers(HttpMethod.GET, "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs",
                    "/v3/api-docs.yaml", "/v3/api-docs/swagger-config").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/health", "/actuator/health", "/api/auth/csrf", "/api/auth/oidc/google", "/api/auth/extension/start").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/oauth/google/callback", "/api/oauth/dropbox/callback",
                    "/api/oauth/onedrive/callback").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/refresh", "/api/auth/logout").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/extension/exchange", "/api/auth/extension/refresh",
                    "/api/auth/extension/logout").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/file-streams/{reference}").permitAll()
                .requestMatchers("/api/file-streams/**").denyAll()
                .requestMatchers("/api/**", "/actuator/**").hasAuthority(JwtTokens.AUTHORITY)
                .anyRequest().denyAll())
            .oauth2ResourceServer(server -> server.jwt(jwt -> jwt.decoder(tokens)))
            .exceptionHandling(errors -> errors.authenticationEntryPoint(new BearerTokenAuthenticationEntryPoint()));
        return http.build();
    }
}
