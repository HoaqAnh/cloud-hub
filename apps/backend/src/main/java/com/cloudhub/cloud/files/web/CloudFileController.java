package com.cloudhub.cloud.files.web;

import com.cloudhub.cloud.files.application.CloudFileService;
import com.cloudhub.provider.DownloadStream;
import com.cloudhub.provider.FileItem;
import com.cloudhub.security.ApiIdentity;
import com.cloudhub.web.FilePageResponse;
import java.security.Principal;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

@RestController
@RequestMapping("/api/accounts/{accountId}")
public class CloudFileController {
    private final CloudFileService files;

    public CloudFileController(CloudFileService files) {
        this.files = files;
    }

    @GetMapping("/files")
    public FilePageResponse listFiles(
        @PathVariable UUID accountId,
        @RequestParam(required = false) String folderId,
        @RequestParam(required = false) String pageToken,
        @RequestParam(defaultValue = "all") String type,
        @RequestParam(defaultValue = "name") String sort,
        Principal principal
    ) {
        return FilePageResponse.from(files.list(ApiIdentity.userId(principal), accountId, folderId, pageToken, type, sort));
    }

    @GetMapping("/catalog")
    public FilePageResponse catalog(@PathVariable UUID accountId, @RequestParam(defaultValue = "all") String type,
                                    @RequestParam(required = false) String pageToken, Principal principal) {
        return FilePageResponse.from(files.catalog(ApiIdentity.userId(principal), accountId, pageToken, type));
    }

    @GetMapping("/files/{fileId}")
    public FileItem getFile(@PathVariable UUID accountId, @PathVariable String fileId, Principal principal) {
        return files.metadata(ApiIdentity.userId(principal), accountId, fileId);
    }

    @GetMapping("/files/{fileId}/content")
    public ResponseEntity<StreamingResponseBody> downloadFile(
        @PathVariable UUID accountId,
        @PathVariable String fileId,
        @RequestParam(defaultValue = "attachment") String disposition,
        Principal principal
    ) {
        return fileContent(files.download(ApiIdentity.userId(principal), accountId, fileId), "inline".equals(disposition));
    }

    @PostMapping("/files")
    public FileItem uploadFile(
        @PathVariable UUID accountId,
        @RequestParam(required = false) String parentId,
        @RequestPart("file") MultipartFile file,
        Principal principal
    ) throws IOException {
        UUID userId = ApiIdentity.userId(principal);
        String mimeType = file.getContentType() == null ? MediaType.APPLICATION_OCTET_STREAM_VALUE : file.getContentType();
        try (var input = file.getInputStream()) {
            return files.upload(userId, accountId, parentId, file.getOriginalFilename(), mimeType, input, file.getSize());
        }
    }

    @GetMapping("/files/{fileId}/thumbnail")
    public ResponseEntity<StreamingResponseBody> thumbnail(
        @PathVariable UUID accountId, @PathVariable String fileId, Principal principal
    ) {
        DownloadStream download = files.thumbnail(ApiIdentity.userId(principal), accountId, fileId);
        HttpHeaders headers = streamHeaders(download);
        return stream(download, headers);
    }

    @PostMapping("/folders")
    public FileItem createFolder(
        @PathVariable UUID accountId,
        @RequestParam(required = false) String parentId,
        @RequestParam String name,
        Principal principal
    ) {
        return files.createFolder(ApiIdentity.userId(principal), accountId, parentId, name);
    }

    @PatchMapping("/files/{fileId}")
    public FileItem renameFile(
        @PathVariable UUID accountId, @PathVariable String fileId, @RequestParam String name, Principal principal
    ) {
        return files.rename(ApiIdentity.userId(principal), accountId, fileId, name);
    }

    @PostMapping("/files/{fileId}/move")
    public FileItem moveFile(@PathVariable UUID accountId, @PathVariable String fileId,
                             @RequestParam String folderId, Principal principal) {
        return files.move(ApiIdentity.userId(principal), accountId, fileId, folderId);
    }

    @DeleteMapping("/files/{fileId}")
    public Map<String, Boolean> trashFile(@PathVariable UUID accountId, @PathVariable String fileId, Principal principal) {
        files.trash(ApiIdentity.userId(principal), accountId, fileId);
        return Map.of("trashed", true);
    }

    static ResponseEntity<StreamingResponseBody> fileContent(DownloadStream download, boolean inlineRequested) {
        HttpHeaders headers = streamHeaders(download);
        MediaType type = headers.getContentType();
        boolean svg = type.getType().equals("image") && type.getSubtype().equals("svg+xml");
        boolean canPreview = type.getType().equals("image") || MediaType.APPLICATION_PDF.includes(type)
            || MediaType.TEXT_PLAIN.includes(type);
        String disposition = inlineRequested && canPreview ? "inline" : "attachment";
        if (svg) headers.set("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'");
        headers.set("Referrer-Policy", "no-referrer");

        String filename = URLEncoder.encode(download.filename(), StandardCharsets.UTF_8).replace("+", "%20");
        headers.set(HttpHeaders.CONTENT_DISPOSITION, disposition + "; filename*=UTF-8''" + filename);
        return stream(download, headers);
    }

    private static HttpHeaders streamHeaders(DownloadStream download) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(download.mimeType()));
        headers.set("X-Content-Type-Options", "nosniff");
        headers.setCacheControl("no-store");
        headers.set("X-Accel-Buffering", "no");
        if (download.size() >= 0) headers.setContentLength(download.size());
        return headers;
    }

    private static ResponseEntity<StreamingResponseBody> stream(DownloadStream download, HttpHeaders headers) {
        return ResponseEntity.ok().headers(headers).body(output -> {
            try (var input = download.input()) {
                input.transferTo(output);
            }
        });
    }
}
