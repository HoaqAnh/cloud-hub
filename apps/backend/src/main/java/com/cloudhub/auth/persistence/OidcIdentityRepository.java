package com.cloudhub.auth.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface OidcIdentityRepository extends JpaRepository<OidcIdentity, OidcIdentity.Key> {
    @Modifying
    @Query(value = """
        INSERT INTO oidc_identities (issuer, subject, user_id)
        VALUES (:issuer, :subject, :userId)
        ON CONFLICT DO NOTHING
        """, nativeQuery = true)
    int insertIfAbsent(String issuer, String subject, UUID userId);
}
