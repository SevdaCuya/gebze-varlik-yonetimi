package tr.gov.gebze.varlik.tasinir;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.BatchPreparedStatementSetter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tr.gov.gebze.varlik.common.PageResponse;
import tr.gov.gebze.varlik.common.SortValidator;

@Repository
public class TasinirCodeRepository {

    private final JdbcClient jdbcClient;
    private final JdbcTemplate jdbcTemplate;

    public TasinirCodeRepository(JdbcClient jdbcClient, JdbcTemplate jdbcTemplate) {
        this.jdbcClient = jdbcClient;
        this.jdbcTemplate = jdbcTemplate;
    }

    public long count() {
        Long c = jdbcClient.sql("SELECT COUNT(*) FROM tasinir_codes").query(Long.class).single();
        return c != null ? c : 0L;
    }

    public void batchInsert(List<TasinirCode> items) {
        if (items == null || items.isEmpty()) return;
        String sql = """
            INSERT INTO tasinir_codes (
                full_code, parent_code, account_code, account_group, level_depth,
                level1_code, level2_code, level3_code, level4_code, level5_code,
                name, full_path, is_leaf
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """;
        jdbcTemplate.batchUpdate(sql, new BatchPreparedStatementSetter() {
            @Override
            public void setValues(PreparedStatement ps, int i) throws SQLException {
                TasinirCode t = items.get(i);
                ps.setString(1, t.fullCode());
                ps.setString(2, t.parentCode());
                ps.setString(3, t.accountCode());
                ps.setString(4, t.accountGroup());
                ps.setInt(5, t.levelDepth());
                ps.setString(6, t.level1Code());
                ps.setString(7, t.level2Code());
                ps.setString(8, t.level3Code());
                ps.setString(9, t.level4Code());
                ps.setString(10, t.level5Code());
                ps.setString(11, t.name());
                ps.setString(12, t.fullPath());
                ps.setInt(13, Boolean.TRUE.equals(t.isLeaf()) ? 1 : 0);
            }

            @Override
            public int getBatchSize() {
                return items.size();
            }
        });
    }

    public PageResponse<TasinirCode> search(
            String q,
            String accountCode,
            String parentCode,
            Integer levelDepth,
            Boolean leafOnly,
            int page,
            int size
    ) {
        SortValidator.validatePagination(page, size);

        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();

        if (q != null && !q.isBlank()) {
            String term = "%" + q.trim() + "%";
            where.append(" AND (full_code LIKE ? OR name LIKE ? OR full_path LIKE ?)");
            params.add(term);
            params.add(term);
            params.add(term);
        }

        if (accountCode != null && !accountCode.isBlank()) {
            where.append(" AND account_code = ?");
            params.add(accountCode.trim());
        }

        if (parentCode != null && !parentCode.isBlank()) {
            where.append(" AND parent_code = ?");
            params.add(parentCode.trim());
        }

        if (levelDepth != null) {
            where.append(" AND level_depth = ?");
            params.add(levelDepth);
        }

        if (Boolean.TRUE.equals(leafOnly)) {
            where.append(" AND is_leaf = 1");
        }

        String countSql = "SELECT COUNT(*) FROM tasinir_codes" + where;
        var countSpec = jdbcClient.sql(countSql);
        for (int i = 0; i < params.size(); i++) {
            countSpec = countSpec.param(i + 1, params.get(i));
        }
        Long totalCount = countSpec.query(Long.class).single();
        long total = totalCount != null ? totalCount : 0L;

        String dataSql = """
            SELECT id, full_code, parent_code, account_code, account_group, level_depth,
                   level1_code, level2_code, level3_code, level4_code, level5_code,
                   name, full_path, is_leaf
            FROM tasinir_codes
        """ + where + " ORDER BY full_code ASC OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";

        List<Object> dataParams = new ArrayList<>(params);
        dataParams.add((long) page * size);
        dataParams.add(size);

        var dataSpec = jdbcClient.sql(dataSql);
        for (int i = 0; i < dataParams.size(); i++) {
            dataSpec = dataSpec.param(i + 1, dataParams.get(i));
        }
        List<TasinirCode> items = dataSpec.query(this::mapRow).list();

        return PageResponse.of(items, total, page, size);
    }

    public List<TasinirCode> findChildren(String parentCode) {
        if (parentCode == null || parentCode.isBlank()) {
            return jdbcClient.sql("""
                SELECT id, full_code, parent_code, account_code, account_group, level_depth,
                       level1_code, level2_code, level3_code, level4_code, level5_code,
                       name, full_path, is_leaf
                FROM tasinir_codes
                WHERE parent_code IS NULL
                ORDER BY full_code ASC
            """).query(this::mapRow).list();
        }
        return jdbcClient.sql("""
            SELECT id, full_code, parent_code, account_code, account_group, level_depth,
                   level1_code, level2_code, level3_code, level4_code, level5_code,
                   name, full_path, is_leaf
            FROM tasinir_codes
            WHERE parent_code = :parentCode
            ORDER BY full_code ASC
        """).param("parentCode", parentCode.trim()).query(this::mapRow).list();
    }

    public Optional<TasinirCode> findByFullCode(String fullCode) {
        return jdbcClient.sql("""
            SELECT id, full_code, parent_code, account_code, account_group, level_depth,
                   level1_code, level2_code, level3_code, level4_code, level5_code,
                   name, full_path, is_leaf
            FROM tasinir_codes
            WHERE full_code = :fullCode
        """).param("fullCode", fullCode.trim()).query(this::mapRow).optional();
    }

    public TasinirCodeSummary getSummary() {
        List<TasinirCodeSummary.AccountGroupCount> groups = jdbcClient.sql("""
            SELECT account_code,
                   MAX(account_group) AS account_group,
                   COUNT(*) AS total_cnt,
                   SUM(CASE WHEN is_leaf = 1 THEN 1 ELSE 0 END) AS leaf_cnt
            FROM tasinir_codes
            GROUP BY account_code
            ORDER BY account_code ASC
        """).query((rs, rowNum) -> new TasinirCodeSummary.AccountGroupCount(
                rs.getString("account_code"),
                rs.getString("account_group"),
                rs.getLong("total_cnt"),
                rs.getLong("leaf_cnt")
        )).list();

        long total = groups.stream().mapToLong(TasinirCodeSummary.AccountGroupCount::totalCount).sum();
        long leaves = groups.stream().mapToLong(TasinirCodeSummary.AccountGroupCount::leafCount).sum();
        return new TasinirCodeSummary(total, leaves, groups);
    }

    private TasinirCode mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new TasinirCode(
                rs.getLong("id"),
                rs.getString("full_code"),
                rs.getString("parent_code"),
                rs.getString("account_code"),
                rs.getString("account_group"),
                rs.getInt("level_depth"),
                rs.getString("level1_code"),
                rs.getString("level2_code"),
                rs.getString("level3_code"),
                rs.getString("level4_code"),
                rs.getString("level5_code"),
                rs.getString("name"),
                rs.getString("full_path"),
                rs.getInt("is_leaf") == 1
        );
    }
}
