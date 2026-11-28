package com.cloudhub.security;

import com.nimbusds.jwt.SignedJWT;
import java.net.URI;
import java.text.ParseException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Component;

@Component
public class JwtTokens implements JwtDecoder {
    public static final String AUTHORITY = "SCOPE_cloudhub.api";
    private final String issuer;
    private final String audience;
    private final Duration ttl;
    private final String keyId;
    private final JwtEncoder encoder;
    private final Map<String, JwtDecoder> decoders = new HashMap<>();
    private final Clock clock = Clock.systemUTC();

    public JwtTokens(@Value("${cloudhub.jwt.issuer}") URI issuer,
                     @Value("${cloudhub.jwt.audience}") String audience,
                     @Value("${cloudhub.jwt.ttl}") Duration ttl,
                     @Value("${cloudhub.jwt.key-id}") String keyId,
                     @Value("${cloudhub.jwt.key}") String key,
                     @Value("${cloudhub.jwt.alternate-key-id}") String alternateKeyId,
                     @Value("${cloudhub.jwt.alternate-key}") String alternateKey,
                     @Value("${cloudhub.oidc.enabled}") boolean oidcEnabled) {
        if (!"https".equals(issuer.getScheme()) || issuer.getHost() == null || issuer.getRawUserInfo() != null
            || issuer.getRawQuery() != null || issuer.getRawFragment() != null || audience.isBlank()
            || ttl.compareTo(Duration.ofSeconds(30)) < 0 || ttl.compareTo(Duration.ofMinutes(10)) > 0) {
            throw new IllegalStateException("Configure CloudHub JWT issuer, audience and a TTL of 30 seconds to 10 minutes");
        }
        this.issuer = issuer.toASCIIString();
        this.audience = audience;
        this.ttl = ttl;
        this.keyId = keyId;

        if (key.isBlank()) {
            if (oidcEnabled || !alternateKey.isBlank() || !alternateKeyId.isBlank()) {
                throw new IllegalStateException("Set CLOUDHUB_JWT_KEY before enabling Google OIDC");
            }
            encoder = null;
            return;
        }
        var signingKey = registerKey(keyId, key);
        encoder = NimbusJwtEncoder.withSecretKey(signingKey).algorithm(MacAlgorithm.HS256)
            .jwkPostProcessor(jwk -> jwk.keyID(keyId)).build();
        if (!alternateKey.isBlank() || !alternateKeyId.isBlank()) {
            registerKey(alternateKeyId, alternateKey);
        }
    }

    public Jwt issue(UUID userId) {
        if (encoder == null) throw new IllegalStateException("CloudHub JWT signing is unavailable");
        Instant now = clock.instant().truncatedTo(ChronoUnit.SECONDS);
        var claimSet = JwtClaimsSet.builder().issuer(issuer).audience(List.of(audience))
            .subject(userId.toString()).issuedAt(now).expiresAt(now.plus(ttl))
            .claim("scope", "cloudhub.api").build();
        var header = JwsHeader.with(MacAlgorithm.HS256).keyId(keyId).build();
        return encoder.encode(JwtEncoderParameters.from(header, claimSet));
    }

    @Override
    public Jwt decode(String token) {
        String id;
        try {
            id = SignedJWT.parse(token).getHeader().getKeyID();
        } catch (ParseException failure) {
            throw new BadJwtException("Invalid CloudHub token");
        }
        var decoder = decoders.get(id);
        if (decoder == null) throw new BadJwtException("Invalid CloudHub token signing key");
        return decoder.decode(token);
    }

    private SecretKey registerKey(String id, String encoded) {
        if (!id.matches("[A-Za-z0-9_-]{1,40}") || decoders.containsKey(id)) {
            throw new IllegalStateException("CloudHub signing key IDs must be valid and distinct");
        }
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(encoded);
        } catch (IllegalArgumentException failure) {
            throw new IllegalStateException("CloudHub signing keys must be Base64", failure);
        }
        if (bytes.length < 32) throw new IllegalStateException("CloudHub signing keys must contain at least 32 bytes");
        var key = new SecretKeySpec(bytes, "HmacSHA256");
        var decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        var timestamp = new JwtTimestampValidator(Duration.ZERO);
        timestamp.setAllowEmptyExpiryClaim(false);
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(timestamp, new JwtIssuerValidator(issuer),
            new JwtClaimValidator<List<String>>(JwtClaimNames.AUD, aud -> aud != null && aud.contains(audience)),
            new JwtClaimValidator<String>(JwtClaimNames.SUB, JwtTokens::isUuid)));
        decoders.put(id, decoder);
        return key;
    }

    private static boolean isUuid(String value) {
        try {
            return value != null && UUID.fromString(value).toString().equals(value);
        } catch (IllegalArgumentException failure) {
            return false;
        }
    }
}
