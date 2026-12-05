package com.cloudhub.cloud.files.application;

import com.cloudhub.cloud.account.application.AccessTokenService;
import com.cloudhub.cloud.account.application.CloudAccountService;
import com.cloudhub.provider.CloudProvider;
import com.cloudhub.provider.DownloadStream;
import com.cloudhub.provider.FileItem;
import com.cloudhub.provider.Page;
import com.cloudhub.provider.ProviderRegistry;
import java.io.InputStream;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class CloudFileService {
    private final CloudAccountService accounts;
    private final ProviderRegistry providers;
    private final AccessTokenService tokens;

    public CloudFileService(CloudAccountService accounts, ProviderRegistry providers, AccessTokenService tokens) {
        this.accounts = accounts;
        this.providers = providers;
        this.tokens = tokens;
    }

    public Page<FileItem> list(UUID userId, UUID accountId, String folderId, String pageToken, String type, String sort) {
        var access = access(userId, accountId);
        return access.provider().listRoot(access.token(), folderId, pageToken, accountId.toString(), type, sort);
    }

    public Page<FileItem> catalog(UUID userId, UUID accountId, String token, String type) {
        var access = access(userId, accountId);
        var page = access.provider().listAccountPage(access.token(), token, accountId.toString(), type);
        var items = page.items().stream().filter(item -> com.cloudhub.provider.FileTypeFilter.matches(item, type)).toList();
        return new Page<>(items, page.nextPageToken());
    }

    public FileItem metadata(UUID userId, UUID accountId, String fileId) {
        var access = access(userId, accountId);
        return access.provider().getMetadata(access.token(), fileId, accountId.toString());
    }

    public DownloadStream download(UUID userId, UUID accountId, String fileId) {
        var access = access(userId, accountId);
        return access.provider().download(access.token(), fileId);
    }

    public FileItem upload(UUID userId, UUID accountId, String parentId, String name, String mimeType,
                           InputStream input, long size) {
        var access = access(userId, accountId);
        return access.provider().upload(access.token(), parentId, name, mimeType, input, size, accountId.toString());
    }

    public DownloadStream thumbnail(UUID userId, UUID accountId, String fileId) {
        var access = access(userId, accountId);
        return access.provider().thumbnail(access.token(), fileId);
    }

    public FileItem createFolder(UUID userId, UUID accountId, String parentId, String name) {
        var access = access(userId, accountId);
        return access.provider().createFolder(access.token(), parentId, name, accountId.toString());
    }

    public FileItem rename(UUID userId, UUID accountId, String fileId, String name) {
        var access = access(userId, accountId);
        return access.provider().rename(access.token(), fileId, name, accountId.toString());
    }

    public FileItem move(UUID userId, UUID accountId, String fileId, String folderId) {
        var access = access(userId, accountId);
        var provider = access.provider();
        if (!provider.capabilities().move()) throw new IllegalArgumentException("Account does not support moving files");
        var file = provider.getMetadata(access.token(), fileId, accountId.toString());
        var folder = provider.getMetadata(access.token(), folderId, accountId.toString());
        if (!"FILE".equals(file.type()) || file.shortcut() || !"FOLDER".equals(folder.type()) || folder.shortcut())
            throw new IllegalArgumentException("Select a file and a destination folder");
        if (folder.id().equals(file.parentId())) throw new IllegalArgumentException("File is already in this folder");
        return provider.move(access.token(), file, folder);
    }

    public void trash(UUID userId, UUID accountId, String fileId) {
        var access = access(userId, accountId);
        access.provider().trash(access.token(), fileId);
    }

    private FileAccess access(UUID userId, UUID accountId) {
        var account = accounts.requireOwned(userId, accountId);
        return new FileAccess(providers.get(account.provider()), tokens.accessToken(account.id()));
    }

    private record FileAccess(CloudProvider provider, String token) {}
}
