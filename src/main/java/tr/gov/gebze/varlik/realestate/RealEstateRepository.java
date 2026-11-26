package tr.gov.gebze.varlik.realestate;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tr.gov.gebze.varlik.common.PageResponse;
import tr.gov.gebze.varlik.common.SortValidator;
import tr.gov.gebze.varlik.security.TenantQueryScope;

@Repository
public class RealEstateRepository {

    private final JdbcClient jdbcClient;
    private final TenantQueryScope tenantQueryScope;

    public RealEstateRepository(JdbcClient jdbcClient, TenantQueryScope tenantQueryScope) {
        this.jdbcClient = jdbcClient;
        this.tenantQueryScope = tenantQueryScope;
    }

    public PageResponse<RealEstate> findPage(String q, String propertyType, Long departmentId, Integer isLeased, String sort, int page, int size) {
        SortValidator.validatePagination(page, size);

        StringBuilder where = new StringBuilder(" WHERE r.is_deleted = 0");
        List<Object> params = new ArrayList<>();

        if (tenantQueryScope.isDeptManager() && tenantQueryScope.getDepartmentId() != null) {
            where.append(" AND r.department_id = ?");
            params.add(tenantQueryScope.getDepartmentId());
        } else if (departmentId != null) {
            where.append(" AND r.department_id = ?");
            params.add(departmentId);
        }

        if (propertyType != null && !propertyType.isBlank() && !"Tümü".equalsIgnoreCase(propertyType)) {
            where.append(" AND r.property_type = ?");
            params.add(propertyType.trim());
        }

        if (isLeased != null) {
            where.append(" AND r.is_leased = ?");
            params.add(isLeased);
        }

        if (q != null && !q.isBlank()) {
            where.append(" AND (LOWER(r.code) LIKE LOWER(?) OR LOWER(r.name) LIKE LOWER(?) OR LOWER(r.neighborhood) LIKE LOWER(?) OR r.block_number LIKE ? OR r.parcel_number LIKE ? OR LOWER(r.tenant_name) LIKE LOWER(?))");
            String term = "%" + q.trim() + "%";
            params.add(term);
            params.add(term);
            params.add(term);
            params.add(term);
            params.add(term);
            params.add(term);
        }

        String countSql = "SELECT COUNT(*) FROM real_estates r " + where;
        var countSpec = jdbcClient.sql(countSql);
        for (int i = 0; i < params.size(); i++) {
            countSpec = countSpec.param(i + 1, params.get(i));
        }
        long total = countSpec.query(Long.class).single();

        String orderBy = "r.id DESC";

        String dataSql = """
            SELECT r.id, r.code, r.name, r.property_type, r.neighborhood, r.block_number, r.parcel_number,
                   r.area_sqm, r.zoning_status, r.ownership_status, r.deed_volume_page,
                   r.department_id, r.department_name, r.allocation_unit,
                   TO_CHAR(r.allocation_date, 'YYYY-MM-DD') AS allocation_date_str,
                   r.is_leased, r.tenant_name, r.lease_contract_no,
                   TO_CHAR(r.lease_start_date, 'YYYY-MM-DD') AS lease_start_date_str,
                   TO_CHAR(r.lease_end_date, 'YYYY-MM-DD') AS lease_end_date_str,
                   r.monthly_rent_amount, r.annual_rent_amount, r.rent_increase_rate,
                   r.ecrimisil_status, r.estimated_value, r.notes,
                   r.cadastre_status,
                   TO_CHAR(r.cadastre_verified_at, 'YYYY-MM-DD HH24:MI') AS cadastre_verified_at_str,
                   r.document_file_url, r.cpi_increase_rate, r.last_ecrimisil_amount,
                   TO_CHAR(r.last_ecrimisil_date, 'YYYY-MM-DD') AS last_ecrimisil_date_str,
                   r.is_active,
                   TO_CHAR(r.created_at, 'YYYY-MM-DD HH24:MI') AS created_at_str,
                   r.created_by
            FROM real_estates r
        """ + where + " ORDER BY " + orderBy + " OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";

        var dataSpec = jdbcClient.sql(dataSql);
        int idx = 1;
        for (Object p : params) {
            dataSpec = dataSpec.param(idx++, p);
        }
        dataSpec = dataSpec.param(idx++, (long) page * size);
        dataSpec = dataSpec.param(idx, size);

        List<RealEstate> items = dataSpec.query(this::mapRow).list();
        return PageResponse.of(items, total, page, size);
    }

    public Optional<RealEstate> findById(Long id) {
        String sql = """
            SELECT r.id, r.code, r.name, r.property_type, r.neighborhood, r.block_number, r.parcel_number,
                   r.area_sqm, r.zoning_status, r.ownership_status, r.deed_volume_page,
                   r.department_id, r.department_name, r.allocation_unit,
                   TO_CHAR(r.allocation_date, 'YYYY-MM-DD') AS allocation_date_str,
                   r.is_leased, r.tenant_name, r.lease_contract_no,
                   TO_CHAR(r.lease_start_date, 'YYYY-MM-DD') AS lease_start_date_str,
                   TO_CHAR(r.lease_end_date, 'YYYY-MM-DD') AS lease_end_date_str,
                   r.monthly_rent_amount, r.annual_rent_amount, r.rent_increase_rate,
                   r.ecrimisil_status, r.estimated_value, r.notes,
                   r.cadastre_status,
                   TO_CHAR(r.cadastre_verified_at, 'YYYY-MM-DD HH24:MI') AS cadastre_verified_at_str,
                   r.document_file_url, r.cpi_increase_rate, r.last_ecrimisil_amount,
                   TO_CHAR(r.last_ecrimisil_date, 'YYYY-MM-DD') AS last_ecrimisil_date_str,
                   r.is_active,
                   TO_CHAR(r.created_at, 'YYYY-MM-DD HH24:MI') AS created_at_str,
                   r.created_by
            FROM real_estates r
            WHERE r.id = :id AND r.is_deleted = 0
        """;
        return jdbcClient.sql(sql).param("id", id).query(this::mapRow).optional();
    }

    public void save(RealEstateRequest req, Long deptId, String deptName, String actor) {
        String sql = """
            INSERT INTO real_estates (
                code, name, property_type, neighborhood, block_number, parcel_number, area_sqm,
                zoning_status, ownership_status, deed_volume_page, department_id, department_name,
                allocation_unit, allocation_date, is_leased, tenant_name, lease_contract_no,
                lease_start_date, lease_end_date, monthly_rent_amount, annual_rent_amount,
                rent_increase_rate, ecrimisil_status, estimated_value, notes,
                cadastre_status, cadastre_verified_at, document_file_url, cpi_increase_rate,
                last_ecrimisil_amount, last_ecrimisil_date,
                is_active, is_deleted, created_at, updated_at, created_by
            ) VALUES (
                :code, :name, :propertyType, :neighborhood, :blockNumber, :parcelNumber, :areaSqm,
                :zoningStatus, :ownershipStatus, :deedVolumePage, :departmentId, :departmentName,
                :allocationUnit, TO_DATE(:allocationDate, 'YYYY-MM-DD'), :isLeased, :tenantName, :leaseContractNo,
                TO_DATE(:leaseStartDate, 'YYYY-MM-DD'), TO_DATE(:leaseEndDate, 'YYYY-MM-DD'), :monthlyRentAmount, :annualRentAmount,
                :rentIncreaseRate, :ecrimisilStatus, :estimatedValue, :notes,
                :cadastreStatus, NULL, :docUrl, :cpiRate,
                :ecrimisilAmt, TO_DATE(:ecrimisilDate, 'YYYY-MM-DD'),
                1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, :createdBy
            )
        """;
        jdbcClient.sql(sql)
                .param("code", req.code())
                .param("name", req.name())
                .param("propertyType", req.propertyType())
                .param("neighborhood", req.neighborhood())
                .param("blockNumber", req.blockNumber())
                .param("parcelNumber", req.parcelNumber())
                .param("areaSqm", req.areaSqm() != null ? req.areaSqm() : 0)
                .param("zoningStatus", req.zoningStatus())
                .param("ownershipStatus", req.ownershipStatus() != null ? req.ownershipStatus() : "BELEDIYE_MULKIYETI")
                .param("deedVolumePage", req.deedVolumePage())
                .param("departmentId", deptId)
                .param("departmentName", deptName)
                .param("allocationUnit", req.allocationUnit())
                .param("allocationDate", req.allocationDate())
                .param("isLeased", req.isLeased() != null ? req.isLeased() : 0)
                .param("tenantName", req.tenantName())
                .param("leaseContractNo", req.leaseContractNo())
                .param("leaseStartDate", req.leaseStartDate())
                .param("leaseEndDate", req.leaseEndDate())
                .param("monthlyRentAmount", req.monthlyRentAmount() != null ? req.monthlyRentAmount() : 0)
                .param("annualRentAmount", req.annualRentAmount() != null ? req.annualRentAmount() : 0)
                .param("rentIncreaseRate", req.rentIncreaseRate())
                .param("ecrimisilStatus", req.ecrimisilStatus())
                .param("estimatedValue", req.estimatedValue() != null ? req.estimatedValue() : 0)
                .param("notes", req.notes())
                .param("cadastreStatus", req.cadastreStatus() != null ? req.cadastreStatus() : "DOGRULANMADI")
                .param("docUrl", req.documentFileUrl())
                .param("cpiRate", req.cpiIncreaseRate())
                .param("ecrimisilAmt", req.lastEcrimisilAmount())
                .param("ecrimisilDate", req.lastEcrimisilDate())
                .param("createdBy", actor)
                .update();
    }

    public void update(Long id, RealEstateRequest req, Long deptId, String deptName, String actor) {
        String sql = """
            UPDATE real_estates SET
                name = :name,
                property_type = :propertyType,
                neighborhood = :neighborhood,
                block_number = :blockNumber,
                parcel_number = :parcelNumber,
                area_sqm = :areaSqm,
                zoning_status = :zoningStatus,
                ownership_status = :ownershipStatus,
                deed_volume_page = :deedVolumePage,
                department_id = :departmentId,
                department_name = :departmentName,
                allocation_unit = :allocationUnit,
                allocation_date = TO_DATE(:allocationDate, 'YYYY-MM-DD'),
                is_leased = :isLeased,
                tenant_name = :tenantName,
                lease_contract_no = :leaseContractNo,
                lease_start_date = TO_DATE(:leaseStartDate, 'YYYY-MM-DD'),
                lease_end_date = TO_DATE(:leaseEndDate, 'YYYY-MM-DD'),
                monthly_rent_amount = :monthlyRentAmount,
                annual_rent_amount = :annualRentAmount,
                rent_increase_rate = :rentIncreaseRate,
                ecrimisil_status = :ecrimisilStatus,
                estimated_value = :estimatedValue,
                notes = :notes,
                cadastre_status = :cadastreStatus,
                document_file_url = :docUrl,
                cpi_increase_rate = :cpiRate,
                last_ecrimisil_amount = :ecrimisilAmt,
                last_ecrimisil_date = TO_DATE(:ecrimisilDate, 'YYYY-MM-DD'),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = :id AND is_deleted = 0
        """;
        jdbcClient.sql(sql)
                .param("name", req.name())
                .param("propertyType", req.propertyType())
                .param("neighborhood", req.neighborhood())
                .param("blockNumber", req.blockNumber())
                .param("parcelNumber", req.parcelNumber())
                .param("areaSqm", req.areaSqm() != null ? req.areaSqm() : 0)
                .param("zoningStatus", req.zoningStatus())
                .param("ownershipStatus", req.ownershipStatus() != null ? req.ownershipStatus() : "BELEDIYE_MULKIYETI")
                .param("deedVolumePage", req.deedVolumePage())
                .param("departmentId", deptId)
                .param("departmentName", deptName)
                .param("allocationUnit", req.allocationUnit())
                .param("allocationDate", req.allocationDate())
                .param("isLeased", req.isLeased() != null ? req.isLeased() : 0)
                .param("tenantName", req.tenantName())
                .param("leaseContractNo", req.leaseContractNo())
                .param("leaseStartDate", req.leaseStartDate())
                .param("leaseEndDate", req.leaseEndDate())
                .param("monthlyRentAmount", req.monthlyRentAmount() != null ? req.monthlyRentAmount() : 0)
                .param("annualRentAmount", req.annualRentAmount() != null ? req.annualRentAmount() : 0)
                .param("rentIncreaseRate", req.rentIncreaseRate())
                .param("ecrimisilStatus", req.ecrimisilStatus())
                .param("estimatedValue", req.estimatedValue() != null ? req.estimatedValue() : 0)
                .param("notes", req.notes())
                .param("cadastreStatus", req.cadastreStatus() != null ? req.cadastreStatus() : "DOGRULANMADI")
                .param("docUrl", req.documentFileUrl())
                .param("cpiRate", req.cpiIncreaseRate())
                .param("ecrimisilAmt", req.lastEcrimisilAmount())
                .param("ecrimisilDate", req.lastEcrimisilDate())
                .param("id", id)
                .update();
    }

    public void delete(Long id, String actor) {
        String sql = "UPDATE real_estates SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = :id";
        jdbcClient.sql(sql).param("id", id).update();
    }

    public long count() {
        return jdbcClient.sql("SELECT COUNT(*) FROM real_estates WHERE is_deleted = 0").query(Long.class).single();
    }

    public List<Map<String, Object>> findRentSchedules(Long realEstateId) {
        String sql = """
            SELECT rs.id, rs.real_estate_id, re.code AS re_code, re.name AS re_name,
                   re.tenant_name, re.lease_contract_no,
                   rs.period_label, TO_CHAR(rs.due_date, 'YYYY-MM-DD') AS due_date_str,
                   rs.accrued_amount, rs.collected_amount, rs.late_fee_amount,
                   rs.status, rs.receipt_no, TO_CHAR(rs.collected_at, 'YYYY-MM-DD HH24:MI') AS collected_str,
                   rs.source_system
            FROM real_estate_rent_schedules rs
            JOIN real_estates re ON re.id = rs.real_estate_id
            WHERE re.is_deleted = 0
              AND (:reId IS NULL OR rs.real_estate_id = :reId)
            ORDER BY rs.due_date DESC, rs.id DESC
        """;
        return jdbcClient.sql(sql).param("reId", realEstateId).query((rs, rn) -> {
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("realEstateId", rs.getLong("real_estate_id"));
            m.put("realEstateCode", rs.getString("re_code"));
            m.put("realEstateName", rs.getString("re_name"));
            m.put("tenantName", rs.getString("tenant_name"));
            m.put("leaseContractNo", rs.getString("lease_contract_no"));
            m.put("periodLabel", rs.getString("period_label"));
            m.put("dueDate", rs.getString("due_date_str"));
            m.put("accruedAmount", rs.getDouble("accrued_amount"));
            m.put("collectedAmount", rs.getDouble("collected_amount"));
            m.put("lateFeeAmount", rs.getDouble("late_fee_amount"));
            m.put("status", rs.getString("status"));
            m.put("receiptNo", rs.getString("receipt_no"));
            m.put("collectedAt", rs.getString("collected_str"));
            m.put("sourceSystem", rs.getString("source_system"));
            return m;
        }).list();
    }

    public int markRentCollected(Long scheduleId, Double amount, String receiptNo) {
        return jdbcClient.sql("""
            UPDATE real_estate_rent_schedules
            SET collected_amount = COALESCE(:amt, accrued_amount + late_fee_amount),
                status = 'TAHSIL_EDILDI',
                receipt_no = COALESCE(:rec, 'GBZ-GEL-2026-' || TO_CHAR(id)),
                collected_at = CURRENT_TIMESTAMP
            WHERE id = :id
        """).param("amt", amount).param("rec", receiptNo).param("id", scheduleId).update();
    }

    private RealEstate mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new RealEstate(
                rs.getLong("id"),
                rs.getString("code"),
                rs.getString("name"),
                rs.getString("property_type"),
                rs.getString("neighborhood"),
                rs.getString("block_number"),
                rs.getString("parcel_number"),
                rs.getBigDecimal("area_sqm"),
                rs.getString("zoning_status"),
                rs.getString("ownership_status"),
                rs.getString("deed_volume_page"),
                rs.getObject("department_id") == null ? null : rs.getLong("department_id"),
                rs.getString("department_name"),
                rs.getString("allocation_unit"),
                rs.getString("allocation_date_str"),
                rs.getInt("is_leased"),
                rs.getString("tenant_name"),
                rs.getString("lease_contract_no"),
                rs.getString("lease_start_date_str"),
                rs.getString("lease_end_date_str"),
                rs.getBigDecimal("monthly_rent_amount"),
                rs.getBigDecimal("annual_rent_amount"),
                rs.getBigDecimal("rent_increase_rate"),
                rs.getString("ecrimisil_status"),
                rs.getBigDecimal("estimated_value"),
                rs.getString("notes"),
                rs.getString("cadastre_status") != null ? rs.getString("cadastre_status") : "DOGRULANMADI",
                rs.getString("cadastre_verified_at_str"),
                rs.getString("document_file_url"),
                rs.getBigDecimal("cpi_increase_rate"),
                rs.getBigDecimal("last_ecrimisil_amount"),
                rs.getString("last_ecrimisil_date_str"),
                rs.getInt("is_active"),
                rs.getString("created_at_str"),
                rs.getString("created_by")
        );
    }
}
