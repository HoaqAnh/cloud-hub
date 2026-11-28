package com.cloudhub.auth.oidc;

import com.cloudhub.auth.persistence.OidcIdentity;
import com.cloudhub.auth.persistence.OidcIdentityRepository;
import com.cloudhub.auth.persistence.User;
import com.cloudhub.auth.persistence.UserRepository;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class GoogleAccountRegistration {
    private final OidcIdentityRepository identities;
    private final UserRepository users;

    GoogleAccountRegistration(OidcIdentityRepository identities, UserRepository users) {
        this.identities = identities;
        this.users = users;
    }

    @Transactional
    public UUID findOrCreate(String issuer, String subject) {
        var key = new OidcIdentity.Key(issuer, subject);
        return identities.findById(key).map(OidcIdentity::getUserId).orElseGet(() -> register(key));
    }

    private UUID register(OidcIdentity.Key key) {
        UUID id = UUID.randomUUID();
        var user = users.saveAndFlush(new User(id, "google-" + id, "{disabled}"));
        if (identities.insertIfAbsent(key.issuer(), key.subject(), id) == 1) return id;

        // A concurrent callback won the identity insert. Discard the provisional user.
        users.delete(user);
        return identities.findById(key).orElseThrow().getUserId();
    }
}
