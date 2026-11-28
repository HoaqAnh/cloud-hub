package com.cloudhub.cloud.oauth.persistence;

import com.cloudhub.provider.ProviderType;
import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface OAuthStateRepository extends JpaRepository<OAuthState, String> {
    @Modifying
    @Query("""
        delete from OAuthState s
        where s.state = :state and s.provider = :provider and s.browserHash = :browserHash and s.expiresAt > :now
        """)
    int consume(String state, ProviderType provider, String browserHash, Instant now);

    @Modifying
    @Query("delete from OAuthState s where s.expiresAt <= :now")
    void deleteExpired(Instant now);
}
