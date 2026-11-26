package tr.gov.gebze.varlik.security;

import java.time.OffsetDateTime;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.lifecycle.AssetLifecycleStatus;
import tr.gov.gebze.varlik.lifecycle.AssetLifecycleValidator;

import static org.junit.jupiter.api.Assertions.*;

class AuditComplianceTest {

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("TenantQueryScope kimliksiz isteklerde varsayılan reddet (1=0) üretmelidir")
    void testTenantQueryScopeDenyByDefault() {
        TenantQueryScope scope = new TenantQueryScope(null, null);
        assertEquals(" 1=0 ", scope.getAssetFilterClause("a"));
        assertEquals(" 1=0 ", scope.getStockItemFilterClause("si"));
    }

    @Test
    @DisplayName("TenantQueryScope DEPT_MANAGER ve STAFF rolleri için izole SQL filtresi üretmelidir")
    void testTenantQueryScopeRoleIsolation() {
        TenantQueryScope scope = new TenantQueryScope(null, null);

        SystemUser mgr = new SystemUser(21L, "fen_mudur", "h", "Fen Müdürü", "f@gebze.bel.tr",
                "DEPT_MANAGER", 11L, null, false, true, OffsetDateTime.now());
        SystemUserDetails mgrDetails = new SystemUserDetails(mgr);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(mgrDetails, null, mgrDetails.getAuthorities()));

        assertEquals(" a.department_id = 11 ", scope.getAssetFilterClause("a"));
        assertEquals(" si.department_id = 11 ", scope.getStockItemFilterClause("si"));

        SystemUser staff = new SystemUser(22L, "personel", "h", "Fatih Koç", "s@gebze.bel.tr",
                "STAFF", 11L, 22L, false, true, OffsetDateTime.now());
        SystemUserDetails staffDetails = new SystemUserDetails(staff);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(staffDetails, null, staffDetails.getAuthorities()));

        String staffFilter = scope.getAssetFilterClause("a");
        assertTrue(staffFilter.contains("sub_aa.personnel_id = 22"));
        assertTrue(staffFilter.contains("sub_aa.status = 'AKTIF'"));
    }

    @Test
    @DisplayName("AssetLifecycleStatus deterministik tek doğruluk kaynağı türetimi ve FSM kuralları çalışmalıdır")
    void testLifecycleSingleSourceOfTruth() {
        assertEquals("Zimmetli", AssetLifecycleStatus.ZIMMETLENDI.getLegacyStatus());
        assertTrue(AssetLifecycleStatus.ZIMMETLENDI.isActive());
        assertEquals("Hurda", AssetLifecycleStatus.HURDAYA_AYRILDI.getLegacyStatus());
        assertFalse(AssetLifecycleStatus.HURDAYA_AYRILDI.isActive());

        AssetLifecycleValidator validator = new AssetLifecycleValidator();
        assertThrows(ApiException.class, () ->
                validator.validateTransition(AssetLifecycleStatus.DEVREDILDI, AssetLifecycleStatus.KULLANIMDA, "ADMIN"));
    }
}
