package com.cloudhub.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.JwtException;

class JwtTokensTest {
    private static final URI ISSUER = URI.create("https://cloudhub.example");
    private static final String AUDIENCE = "cloudhub-api";
    private static final UUID USER = UUID.randomUUID();
    private static final byte[] PRIMARY = "primary-test-key-of-32-bytes-0001".getBytes(StandardCharsets.UTF_8);
    private static final byte[] ALTERNATE = "other-test-key-of-32-bytes-0000002".getBytes(StandardCharsets.UTF_8);

    private final JwtTokens tokens = new JwtTokens(ISSUER, AUDIENCE, Duration.ofMinutes(5), "current",
        base64(PRIMARY), "alternate", base64(ALTERNATE), true);

    @Test
    void issuesCloudHubTokensAndAcceptsTokensFromTheAlternateKeyDuringRotation() throws Exception {
        var issued = tokens.issue(USER);
        assertThat(tokens.decode(issued.getTokenValue()).getSubject()).isEqualTo(USER.toString());
        assertThat(Duration.between(issued.getIssuedAt(), issued.getExpiresAt())).isEqualTo(Duration.ofMinutes(5));
        assertThat(tokens.decode(signed("alternate", ALTERNATE, validClaims())).getSubject())
            .isEqualTo(USER.toString());
    }

    @Test
    void rejectsWrongKeysIssuersAudiencesSubjectsAndExpiredOrMissingExpirations() throws Exception {
        var rejected = new String[] {
            signed("unknown", PRIMARY, validClaims()),
            signed("current", ALTERNATE, validClaims()),
            signed("current", PRIMARY, validClaims().issuer("https://accounts.google.com")),
            signed("current", PRIMARY, validClaims().audience("google-client")),
            signed("current", PRIMARY, validClaims().subject("admin")),
            signed("current", PRIMARY, validClaims().expirationTime(Date.from(Instant.now().minusSeconds(1)))),
            signed("current", PRIMARY, validClaims().expirationTime(null))
        };
        for (String token : rejected) {
            assertThatThrownBy(() -> tokens.decode(token)).isInstanceOf(JwtException.class);
        }
    }

    private static JWTClaimsSet.Builder validClaims() {
        return new JWTClaimsSet.Builder().issuer(ISSUER.toString()).audience(AUDIENCE).subject(USER.toString())
            .expirationTime(Date.from(Instant.now().plusSeconds(60)));
    }

    private static String signed(String id, byte[] key, JWTClaimsSet.Builder claims) throws JOSEException {
        var jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.HS256).keyID(id).build(), claims.build());
        jwt.sign(new MACSigner(key));
        return jwt.serialize();
    }

    private static String base64(byte[] key) {
        return Base64.getEncoder().encodeToString(key);
    }
}
