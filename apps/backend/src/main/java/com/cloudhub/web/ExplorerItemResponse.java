package com.cloudhub.web;

import com.cloudhub.provider.FileItem;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_DEFAULT;
import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

@JsonInclude(NON_NULL)
public record ExplorerItemResponse(
    String id, String name, String type, String parentId, Long size, Instant modifiedAt, String iconKind,
    @JsonInclude(NON_DEFAULT) boolean shortcut, String shortcutTargetId,
    @JsonInclude(NON_DEFAULT) boolean nativeDoc, @JsonInclude(NON_DEFAULT) boolean hasThumbnail,
    @JsonInclude(NON_DEFAULT) boolean previewable
) {
    public static ExplorerItemResponse from(FileItem file) {
        String icon = file.mimeType().startsWith("image/") ? "image"
            : "application/pdf".equals(file.mimeType()) ? "pdf" : null;
        return new ExplorerItemResponse(file.id(), file.name(), file.type(), file.parentId(), file.size(), file.modifiedAt(),
            icon, file.shortcut(), file.shortcutTargetId(), file.nativeDoc(),
            file.thumbnailUrl() != null && !file.thumbnailUrl().isBlank(), file.previewable());
    }
}
