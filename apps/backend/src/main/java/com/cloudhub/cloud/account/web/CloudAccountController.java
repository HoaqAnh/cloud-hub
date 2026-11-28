package com.cloudhub.cloud.account.web;

import com.cloudhub.cloud.account.application.CloudAccountService;
import com.cloudhub.cloud.account.application.CloudAccountService.AccountSummary;
import com.cloudhub.provider.StorageQuota;
import com.cloudhub.security.ApiIdentity;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts")
public class CloudAccountController {
    private final CloudAccountService accounts;

    public CloudAccountController(CloudAccountService accounts) {
        this.accounts = accounts;
    }

    @GetMapping
    public List<AccountSummary> listAccounts(Principal principal) {
        return accounts.list(ApiIdentity.userId(principal));
    }

    @GetMapping("/{accountId}/quota")
    public StorageQuota getQuota(@PathVariable UUID accountId, Principal principal) {
        return accounts.quota(ApiIdentity.userId(principal), accountId);
    }

    @DeleteMapping("/{accountId}")
    public Map<String, Boolean> disconnect(@PathVariable UUID accountId, Principal principal) {
        accounts.disconnect(ApiIdentity.userId(principal), accountId);
        return Map.of("disconnected", true);
    }
}
