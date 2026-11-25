package tr.gov.gebze.varlik.asset;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class AssetComponentRepository {

    private final JdbcClient jdbcClient;

    public AssetComponentRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public List<AssetComponent> findByAssetId(Long assetId) {
        String sql = """
            SELECT id, asset_id, component_type, component_name, slot_or_position,
                   brand_model, serial_number, capacity_or_spec, status, condition_status,
                   additional_cost,
                   TO_CHAR(installed_at, 'YYYY-MM-DD HH24:MI') AS inst_at,
                   installed_by,
                   TO_CHAR(removed_at, 'YYYY-MM-DD HH24:MI') AS rem_at,
                   notes
            FROM asset_components
            WHERE asset_id = :assetId
            ORDER BY CASE WHEN status = 'AKTIF_TAKILI' THEN 0 ELSE 1 END, id ASC
        """;
        return jdbcClient.sql(sql)
                .param("assetId", assetId)
                .query(this::mapComponent)
                .list();
    }

    public Optional<AssetComponent> findById(Long id) {
        String sql = """
            SELECT id, asset_id, component_type, component_name, slot_or_position,
                   brand_model, serial_number, capacity_or_spec, status, condition_status,
                   additional_cost,
                   TO_CHAR(installed_at, 'YYYY-MM-DD HH24:MI') AS inst_at,
                   installed_by,
                   TO_CHAR(removed_at, 'YYYY-MM-DD HH24:MI') AS rem_at,
                   notes
            FROM asset_components
            WHERE id = :id
        """;
        return jdbcClient.sql(sql)
                .param("id", id)
                .query(this::mapComponent)
                .optional();
    }

    public Long saveComponent(AssetComponent comp) {
        String sql = """
            INSERT INTO asset_components (
                asset_id, component_type, component_name, slot_or_position,
                brand_model, serial_number, capacity_or_spec, status,
                condition_status, additional_cost, installed_by, notes
            ) VALUES (
                :assetId, :componentType, :componentName, :slotOrPosition,
                :brandModel, :serialNumber, :capacityOrSpec, :status,
                :condition, :additionalCost, :installedBy, :notes
            )
        """;
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcClient.sql(sql)
                .param("assetId", comp.assetId())
                .param("componentType", comp.componentType())
                .param("componentName", comp.componentName())
                .param("slotOrPosition", comp.slotOrPosition())
                .param("brandModel", comp.brandModel())
                .param("serialNumber", comp.serialNumber())
                .param("capacityOrSpec", comp.capacityOrSpec())
                .param("status", comp.status() != null ? comp.status() : "AKTIF_TAKILI")
                .param("condition", comp.condition() != null ? comp.condition() : "Çok İyi")
                .param("additionalCost", comp.additionalCost() != null ? comp.additionalCost() : 0.0)
                .param("installedBy", comp.installedBy() != null ? comp.installedBy() : "Sistem Yöneticisi")
                .param("notes", comp.notes())
                .update(keyHolder, new String[]{"ID"});

        Number key = keyHolder.getKey();
        return key != null ? key.longValue() : null;
    }

    public void updateComponentStatus(Long id, String newStatus, String notes) {
        String sql = """
            UPDATE asset_components
            SET status = :status,
                removed_at = CASE WHEN :status <> 'AKTIF_TAKILI' THEN CURRENT_TIMESTAMP ELSE NULL END,
                notes = COALESCE(:notes, notes)
            WHERE id = :id
        """;
        jdbcClient.sql(sql)
                .param("status", newStatus)
                .param("notes", notes)
                .param("id", id)
                .update();
    }

    public List<AssetComponentHistory> findHistoryByAssetId(Long assetId) {
        String sql = """
            SELECT id, asset_id, component_id, action_type, component_type,
                   slot_or_position, old_value, new_value, old_part_disposition,
                   cost_delta, reflected_to_asset_value, maintenance_id,
                   assignee_at_time, performed_by,
                   TO_CHAR(performed_at, 'YYYY-MM-DD HH24:MI') AS perf_at,
                   reason_or_notes
            FROM asset_component_history
            WHERE asset_id = :assetId
            ORDER BY performed_at DESC, id DESC
        """;
        return jdbcClient.sql(sql)
                .param("assetId", assetId)
                .query(this::mapHistory)
                .list();
    }

    public void saveHistory(AssetComponentHistory hist) {
        String sql = """
            INSERT INTO asset_component_history (
                asset_id, component_id, action_type, component_type,
                slot_or_position, old_value, new_value, old_part_disposition,
                cost_delta, reflected_to_asset_value, maintenance_id,
                assignee_at_time, performed_by, reason_or_notes
            ) VALUES (
                :assetId, :componentId, :actionType, :componentType,
                :slotOrPosition, :oldValue, :newValue, :oldPartDisposition,
                :costDelta, :reflected, :maintenanceId,
                :assigneeAtTime, :performedBy, :reasonOrNotes
            )
        """;
        jdbcClient.sql(sql)
                .param("assetId", hist.assetId())
                .param("componentId", hist.componentId())
                .param("actionType", hist.actionType())
                .param("componentType", hist.componentType())
                .param("slotOrPosition", hist.slotOrPosition())
                .param("oldValue", hist.oldValue())
                .param("newValue", hist.newValue())
                .param("oldPartDisposition", hist.oldPartDisposition())
                .param("costDelta", hist.costDelta() != null ? hist.costDelta() : 0.0)
                .param("reflected", Boolean.TRUE.equals(hist.reflectedToAssetValue()) ? 1 : 0)
                .param("maintenanceId", hist.maintenanceId())
                .param("assigneeAtTime", hist.assigneeAtTime())
                .param("performedBy", hist.performedBy() != null ? hist.performedBy() : "Sistem Yöneticisi")
                .param("reasonOrNotes", hist.reasonOrNotes())
                .update();
    }

    public void addValueToAsset(Long assetId, double delta) {
        jdbcClient.sql("""
            UPDATE assets
            SET estimated_value = COALESCE(estimated_value, 0) + :delta,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = :assetId AND is_deleted = 0
        """)
        .param("delta", delta)
        .param("assetId", assetId)
        .update();
    }

    private AssetComponent mapComponent(ResultSet rs, int rowNum) throws SQLException {
        return new AssetComponent(
                rs.getLong("id"),
                rs.getLong("asset_id"),
                rs.getString("component_type"),
                rs.getString("component_name"),
                rs.getString("slot_or_position"),
                rs.getString("brand_model"),
                rs.getString("serial_number"),
                rs.getString("capacity_or_spec"),
                rs.getString("status"),
                rs.getString("condition_status"),
                rs.getObject("additional_cost") != null ? rs.getDouble("additional_cost") : 0.0,
                rs.getString("inst_at"),
                rs.getString("installed_by"),
                rs.getString("rem_at"),
                rs.getString("notes")
        );
    }

    private AssetComponentHistory mapHistory(ResultSet rs, int rowNum) throws SQLException {
        return new AssetComponentHistory(
                rs.getLong("id"),
                rs.getLong("asset_id"),
                rs.getObject("component_id") != null ? rs.getLong("component_id") : null,
                rs.getString("action_type"),
                rs.getString("component_type"),
                rs.getString("slot_or_position"),
                rs.getString("old_value"),
                rs.getString("new_value"),
                rs.getString("old_part_disposition"),
                rs.getObject("cost_delta") != null ? rs.getDouble("cost_delta") : 0.0,
                rs.getInt("reflected_to_asset_value") == 1,
                rs.getObject("maintenance_id") != null ? rs.getLong("maintenance_id") : null,
                rs.getString("assignee_at_time"),
                rs.getString("performed_by"),
                rs.getString("perf_at"),
                rs.getString("reason_or_notes")
        );
    }
}
