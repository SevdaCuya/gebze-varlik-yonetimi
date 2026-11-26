package tr.gov.gebze.varlik.approval;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.security.SystemUserDetails;

@RestController
@RequestMapping("/api/approvals")
public class ApprovalWorkflowController {

    private final ApprovalWorkflowService workflowService;

    public ApprovalWorkflowController(ApprovalWorkflowService workflowService) {
        this.workflowService = workflowService;
    }

    @GetMapping
    public List<ApprovalRequest> listRequests(
            @RequestParam(required = false) String status,
            @RequestParam(name = "department_id", required = false) Long departmentId,
            @RequestParam(name = "target_type", required = false) String targetType
    ) {
        return workflowService.listRequests(status, departmentId, targetType);
    }

    @GetMapping("/{id}")
    public ApprovalRequest getRequestById(@PathVariable Long id) {
        return workflowService.getRequest(id);
    }

    @GetMapping("/{id}/disposal-report")
    public ApprovalDisposalReportResponse getDisposalReport(@PathVariable Long id) {
        return workflowService.getDisposalReport(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApprovalRequest createRequest(@RequestBody CreateApprovalRequest req, HttpServletRequest httpRequest) {
        SystemUserDetails currentUser = getCurrentUser();
        return workflowService.createRequest(req, currentUser.getId(), currentUser.getUsername(), currentUser.getDepartmentId());
    }

    @PostMapping("/{id}/decide")
    public ApprovalRequest decideRequest(@PathVariable Long id, @RequestBody ApprovalDecisionRequest decision, HttpServletRequest httpRequest) {
        SystemUserDetails currentUser = getCurrentUser();
        return workflowService.decideRequest(id, decision, currentUser.getId(), currentUser.getUsername(), httpRequest.getRemoteAddr());
    }

    @GetMapping("/{id}/commission")
    public java.util.List<java.util.Map<String, Object>> getCommission(@PathVariable Long id) {
        return workflowService.getCommissionSignatures(id);
    }

    public record CommissionSignRequest(Integer stepOrder, Boolean approve, String notes) {}

    @PostMapping("/{id}/commission/sign")
    public java.util.List<java.util.Map<String, Object>> signCommission(
            @PathVariable Long id,
            @RequestBody CommissionSignRequest body,
            HttpServletRequest httpRequest
    ) {
        SystemUserDetails currentUser = getCurrentUser();
        int step = (body != null && body.stepOrder() != null) ? body.stepOrder() : 2;
        boolean approve = body == null || body.approve() == null || body.approve();
        String notes = body != null ? body.notes() : null;
        return workflowService.signCommissionStep(
                id, step, approve, notes,
                currentUser.getId(),
                currentUser.getFullName() != null ? currentUser.getFullName() : currentUser.getUsername(),
                httpRequest.getRemoteAddr()
        );
    }

    private SystemUserDetails getCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof SystemUserDetails userDetails)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Oturum açmış kullanıcı bulunamadı.");
        }
        return userDetails;
    }
}
