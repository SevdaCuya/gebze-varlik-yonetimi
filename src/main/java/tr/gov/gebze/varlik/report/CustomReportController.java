package tr.gov.gebze.varlik.report;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tr.gov.gebze.varlik.common.AuthService;
import tr.gov.gebze.varlik.security.TenantQueryScope;

@RestController
@RequestMapping("/api/reports")
public class CustomReportController {

    private final CustomReportService customReportService;
    private final AuthService authService;
    private final TenantQueryScope tenantQueryScope;

    public CustomReportController(CustomReportService customReportService, AuthService authService, TenantQueryScope tenantQueryScope) {
        this.customReportService = customReportService;
        this.authService = authService;
        this.tenantQueryScope = tenantQueryScope;
    }

    @PostMapping("/custom")
    public CustomReportResponse generateCustomReport(@RequestBody(required = false) CustomReportRequest request) {
        CustomReportRequest finalReq = request != null ? request : new CustomReportRequest(
                null, null, null, null, null, null, null, null, null, null, null
        );
        return customReportService.generateReport(finalReq);
    }

    @GetMapping("/saved-views")
    public List<CustomReportView> listSavedViews() {
        return customReportService.findAllSavedViews();
    }

    @PostMapping("/saved-views")
    @ResponseStatus(HttpStatus.CREATED)
    public CustomReportView createSavedView(@RequestBody Map<String, String> body) {
        tenantQueryScope.enforceStaffModuleRestriction("reports");
        String viewName = body.get("viewName");
        String description = body.get("description");
        String selectedColumns = body.get("selectedColumns");
        String filterCriteria = body.get("filterCriteria");
        String userFullName = authService.getCurrentUserSession().fullName();

        return customReportService.createSavedView(viewName, description, selectedColumns, filterCriteria, userFullName);
    }

    @DeleteMapping("/saved-views/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSavedView(@PathVariable Long id) {
        tenantQueryScope.enforceStaffModuleRestriction("reports");
        customReportService.deleteSavedView(id);
    }
}
