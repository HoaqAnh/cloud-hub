package com.cloudhub.auth.session;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface AuthSessionRepository extends JpaRepository<AuthSession, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<AuthSession> findByTokenHashAndClientType(String tokenHash, AuthSessionService.ClientType clientType);

    @Modifying
    @Query("delete from AuthSession s where s.idleExpiresAt <= :now")
    void deleteExpired(Instant now);
}
