package tr.gov.gebze.varlik.realestate;

import jakarta.annotation.PostConstruct;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.common.PageResponse;
import tr.gov.gebze.varlik.hierarchy.Department;
import tr.gov.gebze.varlik.hierarchy.HierarchyRepository;
import tr.gov.gebze.varlik.security.SecurityAuditService;
import tr.gov.gebze.varlik.security.TenantQueryScope;

@Service
public class RealEstateService {

    private final RealEstateRepository realEstateRepository;
    private final HierarchyRepository hierarchyRepository;
    private final SecurityAuditService securityAuditService;
    private final TenantQueryScope tenantQueryScope;

    public RealEstateService(
            RealEstateRepository realEstateRepository,
            HierarchyRepository hierarchyRepository,
            SecurityAuditService securityAuditService,
            TenantQueryScope tenantQueryScope
    ) {
        this.realEstateRepository = realEstateRepository;
        this.hierarchyRepository = hierarchyRepository;
        this.securityAuditService = securityAuditService;
        this.tenantQueryScope = tenantQueryScope;
    }

    @PostConstruct
    public void initSeedData() {
        try {
            if (realEstateRepository.count() == 0) {
                seedInitialRealEstates();
            }
        } catch (Exception ignored) {
            // Tablo henuz olusturulmamis olabilir veya ilk acilis
        }
    }

    private void seedInitialRealEstates() {
        realEstateRepository.save(new RealEstateRequest(
                "GBZ-TMZ-001",
                "Gebze Belediyesi Ana Hizmet Kompleksi ve Meydan Ticari Alanları",
                "BINA",
                "Sultan Orhan Mahallesi",
                "1420",
                "1",
                new BigDecimal("8450.00"),
                "Kamu Hizmet ve Ticaret Alanı",
                "BELEDIYE_MULKIYETI",
                "Cilt 42 / Sayfa 115",
                1L,
                "Destek Hizmetleri Müdürlüğü",
                "2020-01-15",
                0,
                null,
                null,
                null,
                null,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                "Düzenli kamu hizmeti tahsisinde",
                new BigDecimal("125000000.00"),
                "T.C. Gebze Belediyesi mülkiyetindeki ana hizmet binası ve yerleşkesi"
        ), 1L, "Destek Hizmetleri Müdürlüğü", "SYSTEM_SEED");

        realEstateRepository.save(new RealEstateRequest(
                "GBZ-TMZ-002",
                "Eski Çarşı 12 Nolu Belediye İşyeri / Dükkan",
                "DUKKAN",
                "Hacı Halil Mahallesi",
                "105",
                "12",
                new BigDecimal("120.00"),
                "Ticari Alan",
                "BELEDIYE_MULKIYETI",
                "Cilt 18 / Sayfa 84",
                1L,
                "Emlak ve İstimlak Müdürlüğü",
                "2022-06-01",
                1,
                "Marmara Kitabevi Ltd. Şti.",
                "2886-2024-K09",
                "2024-01-01",
                "2026-12-31",
                new BigDecimal("35000.00"),
                new BigDecimal("420000.00"),
                new BigDecimal("55.00"),
                "Kira sözleşmesi faal",
                new BigDecimal("14500000.00"),
                "2886 sayılı Devlet İhale Kanunu kapsamında kiraya verilmiştir."
        ), 1L, "Destek Hizmetleri Müdürlüğü", "SYSTEM_SEED");

        realEstateRepository.save(new RealEstateRequest(
                "GBZ-TMZ-003",
                "Gaziler Dağı Sosyal Tesis ve Kafeterya Alanı",
                "TESIS",
                "Gaziler Mahallesi",
                "890",
                "4",
                new BigDecimal("3200.00"),
                "Sosyal ve Kültürel Tesis",
                "TAHSISLI",
                "Cilt 31 / Sayfa 40",
                1L,
                "Sosyal Yardım İşleri Müdürlüğü",
                "2023-04-10",
                0,
                null,
                null,
                null,
                null,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                "Sosyal belediyecilik faaliyeti",
                new BigDecimal("28000000.00"),
                "Sosyal tesis ve rekreasyon alanı"
        ), 1L, "Destek Hizmetleri Müdürlüğü", "SYSTEM_SEED");

        realEstateRepository.save(new RealEstateRequest(
                "GBZ-TMZ-004",
                "Barış Mahallesi Katlı Otopark ve Açık Alanı",
                "ARSA",
                "Barış Mahallesi",
                "340",
                "8",
                new BigDecimal("1850.00"),
                "Otopark Alanı",
                "BELEDIYE_MULKIYETI",
                "Cilt 55 / Sayfa 12",
                11L,
                "Fen İşleri Müdürlüğü",
                "2021-09-01",
                1,
                "Gebze Otopark İşletmeciliği A.Ş.",
                "2886-2023-O14",
                "2023-07-01",
                "2026-06-30",
                new BigDecimal("48000.00"),
                new BigDecimal("576000.00"),
                new BigDecimal("52.50"),
                "2886 Kapsamında düzenli kira geliri",
                new BigDecimal("32000000.00"),
                "2886 sayılı Kanun hükümleri gereğince 3 yıllık ihale sözleşmesi"
        ), 11L, "Fen İşleri Müdürlüğü", "SYSTEM_SEED");
    }

    public PageResponse<RealEstate> findPage(String q, String propertyType, Long departmentId, Integer isLeased, String sort, int page, int size) {
        return realEstateRepository.findPage(q, propertyType, departmentId, isLeased, sort, page, size);
    }

    public RealEstate findById(Long id) {
        RealEstate r = realEstateRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Taşınmaz kaydı bulunamadı (ID: " + id + ")."));
        if (tenantQueryScope.isDeptManager() && tenantQueryScope.getDepartmentId() != null) {
            if (r.departmentId() != null && !r.departmentId().equals(tenantQueryScope.getDepartmentId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Bu taşınmaz kaydını görüntüleme yetkiniz yok.");
            }
        }
        return r;
    }

    @Transactional
    public RealEstate createRealEstate(RealEstateRequest req, String actor, String clientIp) {
        if (req == null || req.name() == null || req.name().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Taşınmaz adı zorunludur.");
        }
        if (req.propertyType() == null || req.propertyType().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Taşınmaz cinsi (arsa, bina vb.) zorunludur.");
        }
        if (req.neighborhood() == null || req.neighborhood().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mahalle bilgisi zorunludur.");
        }
        if (req.blockNumber() == null || req.blockNumber().isBlank() || req.parcelNumber() == null || req.parcelNumber().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Ada ve Parsel numaraları zorunludur.");
        }

        Long deptId = req.departmentId();
        if (tenantQueryScope.isDeptManager()) {
            deptId = tenantQueryScope.getDepartmentId();
        }
        String deptName = "Destek Hizmetleri Müdürlüğü";
        if (deptId != null) {
            Optional<Department> d = hierarchyRepository.findDepartmentById(deptId);
            if (d.isPresent()) {
                deptName = d.get().name();
            }
        }

        String code = req.code();
        if (code == null || code.isBlank()) {
            code = "GBZ-TMZ-" + System.currentTimeMillis() % 1000000;
        }

        RealEstateRequest finalReq = new RealEstateRequest(
                code, req.name().trim(), req.propertyType().trim(), req.neighborhood().trim(),
                req.blockNumber().trim(), req.parcelNumber().trim(), req.areaSqm(), req.zoningStatus(),
                req.ownershipStatus(), req.deedVolumePage(), deptId, req.allocationUnit(),
                req.allocationDate(), req.isLeased(), req.tenantName(), req.leaseContractNo(),
                req.leaseStartDate(), req.leaseEndDate(), req.monthlyRentAmount(), req.annualRentAmount(),
                req.rentIncreaseRate(), req.ecrimisilStatus(), req.estimatedValue(), req.notes()
        );

        realEstateRepository.save(finalReq, deptId, deptName, actor);

        securityAuditService.logAction(
                "TASINMAZ_KAYIT",
                "RealEstate",
                (Long) null,
                actor,
                clientIp,
                "Yeni taşınmaz kaydı oluşturuldu: " + finalReq.name() + " (" + finalReq.blockNumber() + "/" + finalReq.parcelNumber() + ")"
        );

        return realEstateRepository.findPage(code, null, null, null, null, 0, 1).items().stream()
                .findFirst()
                .orElse(null);
    }

    @Transactional
    public RealEstate updateRealEstate(Long id, RealEstateRequest req, String actor, String clientIp) {
        RealEstate existing = findById(id);

        Long deptId = req.departmentId() != null ? req.departmentId() : existing.departmentId();
        if (tenantQueryScope.isDeptManager()) {
            deptId = tenantQueryScope.getDepartmentId();
        }
        String deptName = existing.departmentName();
        if (deptId != null && !deptId.equals(existing.departmentId())) {
            deptName = hierarchyRepository.findDepartmentById(deptId).map(Department::name).orElse(deptName);
        }

        realEstateRepository.update(id, req, deptId, deptName, actor);

        securityAuditService.logAction(
                "TASINMAZ_GUNCELLE",
                "RealEstate",
                id,
                actor,
                clientIp,
                "Taşınmaz bilgileri güncellendi: " + req.name()
        );

        return findById(id);
    }

    @Transactional
    public void deleteRealEstate(Long id, String actor, String clientIp) {
        RealEstate existing = findById(id);
        realEstateRepository.delete(id, actor);

        securityAuditService.logAction(
                "TASINMAZ_SILME",
                "RealEstate",
                id,
                actor,
                clientIp,
                "Taşınmaz kaydı silindi (Arşivlendi): " + existing.name()
        );
    }

    public java.util.List<java.util.Map<String, Object>> getRentSchedules(Long realEstateId) {
        return realEstateRepository.findRentSchedules(realEstateId);
    }

    @Transactional
    public void collectRentSchedule(Long scheduleId, Double amount, String receiptNo, String actor, String clientIp) {
        int updated = realEstateRepository.markRentCollected(scheduleId, amount, receiptNo);
        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Kira tahakkuk kaydı bulunamadı.");
        }
        securityAuditService.logAction("KIRA_TAHSILAT", "RealEstateRent", scheduleId, actor, clientIp,
                "Kira tahakkuku tahsil edildi (Makbuz: " + (receiptNo != null ? receiptNo : "Otomatik") + ").");
    }
}
