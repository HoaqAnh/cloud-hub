package com.cloudhub.cloud.transfer.web;

import com.cloudhub.cloud.transfer.application.MoveCompletionService;
import com.cloudhub.cloud.transfer.application.MoveCompletionService.PendingMoveSummary;
import com.cloudhub.cloud.transfer.application.TransferService;
import com.cloudhub.cloud.transfer.application.TransferService.TransferCommand;
import com.cloudhub.cloud.transfer.application.TransferService.TransferResult;
import com.cloudhub.security.ApiIdentity;
import java.io.IOException;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/transfers")
public class TransferController {
    private final TransferService transfers;
    private final MoveCompletionService moves;

    public TransferController(TransferService transfers, MoveCompletionService moves) {
        this.transfers = transfers;
        this.moves = moves;
    }

    @GetMapping("/pending")
    public List<PendingMoveSummary> pendingMoves(Principal principal) {
        return moves.listPending(ApiIdentity.userId(principal));
    }

    @PostMapping
    public TransferResult transferFile(@RequestBody TransferRequest request, Principal principal) throws IOException {
        return transfers.transfer(ApiIdentity.userId(principal), new TransferCommand(request.sourceAccountId(),
            request.sourceFileId(), request.destinationAccountId(), request.destinationFolderId(), request.mode()));
    }

    @PostMapping("/{retryId}/retry-source")
    public Map<String, Boolean> retryMove(@PathVariable UUID retryId, Principal principal) {
        if (!transfers.retryMove(ApiIdentity.userId(principal), retryId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Pending move not found");
        }
        return Map.of("moved", true);
    }

    public record TransferRequest(UUID sourceAccountId, String sourceFileId, UUID destinationAccountId,
                                  String destinationFolderId, String mode) {}
}
