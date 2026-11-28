package com.cloudhub.auth.extension;

import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface ExtensionExchangeCodeRepository extends JpaRepository<ExtensionExchangeCode, String> {
    @Modifying
    @Query("""
        delete from ExtensionExchangeCode c
        where c.codeHash = :hash and c.challenge = :challenge and c.expiresAt > :now
        """)
    int consume(String hash, String challenge, Instant now);

    @Modifying
    @Query("delete from ExtensionExchangeCode c where c.expiresAt <= :now")
    void deleteExpired(Instant now);
}
