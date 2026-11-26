package tr.gov.gebze.varlik.realestate;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tr.gov.gebze.varlik.common.AuthService;
import tr.gov.gebze.varlik.common.PageResponse;
import tr.gov.gebze.varlik.common.UserSession;
import tr.gov.gebze.varlik.security.ClientIpResolver;

@RestController
@RequestMapping("/api/real-estates")
public class RealEstateController {

    private final RealEstateService realEstateService;
    private final AuthService authService;
    private final ClientIpResolver clientIpResolver;

    public RealEstateController(RealEstateService realEstateService, AuthService authService, ClientIpResolver clientIpResolver) {
        this.realEstateService = realEstateService;
        this.authService = authService;
        this.clientIpResolver = clientIpResolver;
    }

    @GetMapping
    public PageResponse<RealEstate> listRealEstates(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) String propertyType,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) Integer isLeased,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        String searchQuery = (query != null && !query.isBlank()) ? query : q;
        return realEstateService.findPage(searchQuery, propertyType, departmentId, isLeased, sort, page, size);
    }

    @GetMapping("/{id}")
    public RealEstate getRealEstate(@PathVariable Long id) {
        return realEstateService.findById(id);
    }

    @PostMapping
    public RealEstate createRealEstate(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestBody RealEstateRequest request,
            HttpServletRequest httpRequest
    ) {
        UserSession session = authService.requireWriteAccess(token);
        String clientIp = clientIpResolver.resolveClientIp(httpRequest);
        return realEstateService.createRealEstate(request, session.fullName(), clientIp);
    }

    @PutMapping("/{id}")
    public RealEstate updateRealEstate(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @PathVariable Long id,
            @RequestBody RealEstateRequest request,
            HttpServletRequest httpRequest
    ) {
        UserSession session = authService.requireWriteAccess(token);
        String clientIp = clientIpResolver.resolveClientIp(httpRequest);
        return realEstateService.updateRealEstate(id, request, session.fullName(), clientIp);
    }

    @DeleteMapping("/{id}")
    public void deleteRealEstate(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @PathVariable Long id,
            HttpServletRequest httpRequest
    ) {
        UserSession session = authService.requireDeleteAccess(token);
        String clientIp = clientIpResolver.resolveClientIp(httpRequest);
        realEstateService.deleteRealEstate(id, session.fullName(), clientIp);
    }

    @GetMapping("/rent-schedules")
    public java.util.List<java.util.Map<String, Object>> listRentSchedules(@RequestParam(required = false) Long realEstateId) {
        return realEstateService.getRentSchedules(realEstateId);
    }

    @PostMapping("/rent-schedules/{scheduleId}/collect")
    public java.util.Map<String, Object> collectRent(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @PathVariable Long scheduleId,
            @RequestBody(required = false) java.util.Map<String, Object> body,
            HttpServletRequest httpRequest
    ) {
        UserSession session = authService.requireWriteAccess(token);
        Double amount = (body != null && body.get("amount") != null) ? Double.valueOf(body.get("amount").toString()) : null;
        String receiptNo = (body != null && body.get("receiptNo") != null) ? body.get("receiptNo").toString() : null;
        realEstateService.collectRentSchedule(scheduleId, amount, receiptNo, session.fullName(), clientIpResolver.resolveClientIp(httpRequest));
        return java.util.Map.of("success", true, "scheduleId", scheduleId);
    }
}
