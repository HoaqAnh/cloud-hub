package com.cloudhub.provider;

import java.util.Map;
import java.util.function.Predicate;
import java.util.regex.Pattern;

public final class FileTypeFilter {
    private FileTypeFilter() {}

    private static Predicate<FileItem> format(String mime, String extensions) {
        var names = Pattern.compile("(?i)\\.(" + extensions + ")$");
        var types = Pattern.compile(mime, Pattern.CASE_INSENSITIVE);
        return item -> "FILE".equals(item.type()) && !item.shortcut() &&
            (types.matcher(item.mimeType()).matches() || names.matcher(item.name()).find());
    }

    private static final Map<String, Predicate<FileItem>> RULES = Map.of(
        "folder", item -> "FOLDER".equals(item.type()),
        "file", item -> "FILE".equals(item.type()),
        "image", format("image/.*", "avif|bmp|gif|heic|heif|ico|jpe?g|png|svg|tiff?|webp"),
        "pdf", format("application/pdf", "pdf"),
        "doc", format("application/(msword|vnd\\.openxmlformats-officedocument\\.wordprocessingml\\..*|vnd\\.google-apps\\.document)", "doc|docx|docm|odt"),
        "excel", format("application/(vnd\\.ms-excel.*|vnd\\.openxmlformats-officedocument\\.spreadsheetml\\..*|vnd\\.google-apps\\.spreadsheet)", "xls|xlsx|xlsm|xlsb|ods")
    );

    public static boolean matches(FileItem item, String type) {
        var rule = type == null ? null : RULES.get(type);
        return rule == null || rule.test(item);
    }
}
