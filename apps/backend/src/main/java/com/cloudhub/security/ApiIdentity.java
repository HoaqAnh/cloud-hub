package com.cloudhub.security;

import java.security.Principal;
import java.util.UUID;

public final class ApiIdentity {
    private ApiIdentity() {}

    public static UUID userId(Principal principal) {
        return UUID.fromString(principal.getName());
    }
}
