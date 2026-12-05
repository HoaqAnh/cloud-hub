package com.cloudhub.provider;

import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class FileTypeFilterTest {
    @ParameterizedTest
    @CsvSource({
        "folder,FOLDER,Pictures,unused,true",
        "file,FOLDER,report.pdf,unused,false",
        "pdf,FILE,REPORT.PDF,application/octet-stream,true",
        "image,FILE,photo.HEIC,application/octet-stream,true",
        "doc,FILE,untitled,application/vnd.google-apps.document,true",
        "excel,FILE,budget.XLSX,application/octet-stream,true",
        "excel,FILE,untitled,application/vnd.google-apps.spreadsheet,true",
        "doc,FILE,budget.xlsx,application/octet-stream,false"
    })
    void recognizesFormat(String filter, String kind, String name, String mime, boolean expected) {
        var item = new FileItem("id", "account", ProviderType.GOOGLE, name, kind, mime, null,
            null, null, false, null, false, null, false);
        assertEquals(expected, FileTypeFilter.matches(item, filter));
    }
}
