package com.cloudhub.cloud.files.application;

import com.cloudhub.cloud.account.application.CloudAccountService;
import com.cloudhub.cloud.files.persistence.FileStreamGrant;
import com.cloudhub.cloud.files.persistence.FileStreamGrantRepository;
import com.cloudhub.security.AuthSecrets;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FileStreamGrants {
    public static final Duration LIFETIME = Duration.ofMinutes(1);

    private final CloudAccountService accounts;
    private final FileStreamGrantRepository grants;

    FileStreamGrants(CloudAccountService accounts, FileStreamGrantRepository grants) {
        this.accounts = accounts;
        this.grants = grants;
    }

    @Transactional
    public String issue(UUID userId, UUID accountId, String fileId, boolean inline, Instant tokenExpiresAt,
                        String browserProof) {
        accounts.findOwned(userId, accountId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        Instant expiresAt = Instant.now().plus(LIFETIME);
        if (tokenExpiresAt.isBefore(expiresAt)) expiresAt = tokenExpiresAt;
        String reference = AuthSecrets.randomToken();
        grants.save(new FileStreamGrant(reference, AuthSecrets.sha256(browserProof),
            userId, accountId, fileId, inline, expiresAt));
        return reference;
    }

    @Transactional
    public FileStreamGrant consume(String reference, String browserProof) {
        var grant = grants.findById(reference).orElse(null);
        if (grant == null || grants.consume(reference, AuthSecrets.sha256(browserProof), Instant.now()) != 1) {
            throw expired();
        }
        return grant;
    }

    public static ResponseStatusException expired() {
        return new ResponseStatusException(HttpStatus.GONE, "File link expired. Open the file again from CloudHub.");
    }

    @Scheduled(cron = "0 */15 * * * *", zone = "UTC")
    @Transactional
    public void deleteExpired() {
        grants.deleteExpired(Instant.now());
    }
}
