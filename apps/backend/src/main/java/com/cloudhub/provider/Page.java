package com.cloudhub.provider;

import java.util.List;

public record Page<T>(List<T> items, String nextPageToken) {
    public static final int SIZE = 20;
}
