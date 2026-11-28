package com.cloudhub.cloud.files.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.cloudhub.provider.DownloadStream;
import java.io.InputStream;
import java.io.OutputStream;
import org.junit.jupiter.api.Test;

class FileContentStreamTest {
    @Test
    void streamsLargeAttachmentsInChunksAndClosesTheProviderStream() throws Exception {
        long bytes = 128L * 1024 * 1024;
        var writes = new CountingSink();
        var source = new GeneratedStream(bytes);
        var response = CloudFileController.fileContent(
            new DownloadStream(source, bytes, "application/octet-stream", "large.zip"), false);

        assertThat(source.remaining).isEqualTo(bytes);
        assertThat(response.getHeaders().getContentLength()).isEqualTo(bytes);
        assertThat(response.getHeaders().getFirst("Content-Disposition")).startsWith("attachment;");
        response.getBody().writeTo(writes);

        assertThat(writes.bytes).isEqualTo(bytes);
        assertThat(writes.maxChunk).isLessThanOrEqualTo(64 * 1024);
        assertThat(source.closed).isTrue();
    }

    private static final class GeneratedStream extends InputStream {
        private long remaining;
        private boolean closed;

        private GeneratedStream(long size) {
            remaining = size;
        }

        @Override
        public int read() {
            if (remaining == 0) return -1;
            remaining--;
            return 0;
        }

        @Override
        public int read(byte[] buffer, int offset, int length) {
            if (remaining == 0) return -1;
            int size = (int) Math.min(length, remaining);
            remaining -= size;
            return size;
        }

        @Override
        public void close() {
            closed = true;
        }
    }

    private static final class CountingSink extends OutputStream {
        private long bytes;
        private int maxChunk;

        @Override
        public void write(int value) {
            bytes++;
            maxChunk = Math.max(maxChunk, 1);
        }

        @Override
        public void write(byte[] data, int offset, int length) {
            bytes += length;
            maxChunk = Math.max(maxChunk, length);
        }
    }
}
