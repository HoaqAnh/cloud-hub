package com.cloudhub.cloud.files.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "file_stream_grants")
public class FileStreamGrant {
    @Id
    @Column(length = 43)
    private String reference;

    @Column(name = "browser_hash", nullable = false, length = 43)
    private String browserHash;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Column(name = "file_id", columnDefinition = "text", nullable = false)
    private String fileId;

    @Column(name = "inline_preview", nullable = false)
    private boolean inlinePreview;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    protected FileStreamGrant() {}

    public FileStreamGrant(String reference, String browserHash, UUID userId, UUID accountId,
                           String fileId, boolean inlinePreview, Instant expiresAt) {
        this.reference = reference;
        this.browserHash = browserHash;
        this.userId = userId;
        this.accountId = accountId;
        this.fileId = fileId;
        this.inlinePreview = inlinePreview;
        this.expiresAt = expiresAt;
    }

    public UUID userId() { return userId; }
    public UUID accountId() { return accountId; }
    public String fileId() { return fileId; }
    public boolean inlinePreview() { return inlinePreview; }
}
