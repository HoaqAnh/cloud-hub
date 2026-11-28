package com.cloudhub.cloud.files.persistence;

import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface FileStreamGrantRepository extends JpaRepository<FileStreamGrant, String> {
    @Modifying
    @Query("""
        delete from FileStreamGrant g
        where g.reference = :reference and g.browserHash = :browserHash and g.expiresAt > :now
        """)
    int consume(String reference, String browserHash, Instant now);

    @Modifying
    @Query("delete from FileStreamGrant g where g.expiresAt <= :now")
    void deleteExpired(Instant now);
}
