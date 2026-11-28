package com.cloudhub.auth.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

public interface OidcIdentityRepository extends JpaRepository<OidcIdentity, OidcIdentity.Key> {}
