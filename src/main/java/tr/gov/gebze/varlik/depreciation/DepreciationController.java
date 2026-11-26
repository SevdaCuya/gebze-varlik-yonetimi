package tr.gov.gebze.varlik.depreciation;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tr.gov.gebze.varlik.common.AuthService;
import tr.gov.gebze.varlik.common.UserSession;

@RestController
@RequestMapping("/api/depreciation")
public class DepreciationController {

    private final DepreciationCalculationService depreciationCalculationService;
    private final AuthService authService;
    private final JdbcClient jdbcClient;

    public DepreciationController(
            DepreciationCalculationService depreciationCalculationService,
            AuthService authService,
            JdbcClient jdbcClient
    ) {
        this.depreciationCalculationService = depreciationCalculationService;
        this.authService = authService;
        this.jdbcClient = jdbcClient;
    }

    @GetMapping("/calculate/{assetId}")
    public List<AssetDepreciationSchedule> calculateSchedule(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @PathVariable Long assetId
    ) {
        authService.requireSession(token);
        return depreciationCalculationService.calculateLifetimeSchedule(assetId);
    }

    @PostMapping("/run-annual")
    public Map<String, Object> runAnnualDepreciation(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestParam(defaultValue = "2026") int fiscalYear
    ) {
        UserSession session = authService.requireAdmin(token);
        return depreciationCalculationService.runAndPostDepreciationForYear(fiscalYear, session.username());
    }

    @GetMapping("/stock-valuation/{stockItemId}")
    public StockValuationItem getStockValuation(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @PathVariable Long stockItemId
    ) {
        authService.requireSession(token);
        return depreciationCalculationService.calculateStockValuation(stockItemId);
    }

    @GetMapping("/schedules")
    public List<Map<String, Object>> listSchedules(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestParam(required = false) Integer fiscalYear,
            @RequestParam(required = false) Long assetId
    ) {
        authService.requireSession(token);
        StringBuilder sql = new StringBuilder("""
            SELECT s.id, s.asset_id, a.code AS asset_code, a.name AS asset_name,
                   s.fiscal_year, s.period_type, s.period_no, s.depreciation_method,
                   s.is_pro_rata, s.pro_rata_months, s.gross_book_value, s.useful_life_years,
                   s.depreciation_rate, s.period_depreciation, s.accumulated_depreciation,
                   s.net_book_value, s.status, TO_CHAR(s.calculated_at, 'YYYY-MM-DD HH24:MI') AS calc_at
            FROM asset_depreciation_schedules s
            JOIN assets a ON a.id = s.asset_id
            WHERE 1=1
        """);

        List<Object> params = new java.util.ArrayList<>();
        if (fiscalYear != null) {
            sql.append(" AND s.fiscal_year = ?");
            params.add(fiscalYear);
        }
        if (assetId != null) {
            sql.append(" AND s.asset_id = ?");
            params.add(assetId);
        }

        sql.append(" ORDER BY s.fiscal_year DESC, s.period_no DESC, s.id DESC FETCH FIRST 200 ROWS ONLY");

        var client = jdbcClient.sql(sql.toString());
        for (int i = 0; i < params.size(); i++) {
            client.param(params.get(i));
        }

        return client.query((rs, rn) -> {
            Map<String, Object> m = new java.util.LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("assetId", rs.getLong("asset_id"));
            m.put("assetCode", rs.getString("asset_code"));
            m.put("assetName", rs.getString("asset_name"));
            m.put("fiscalYear", rs.getInt("fiscal_year"));
            m.put("periodType", rs.getString("period_type"));
            m.put("periodNo", rs.getInt("period_no"));
            m.put("depreciationMethod", rs.getString("depreciation_method"));
            m.put("isProRata", rs.getInt("is_pro_rata") == 1);
            m.put("proRataMonths", rs.getInt("pro_rata_months"));
            m.put("grossBookValue", rs.getDouble("gross_book_value"));
            m.put("usefulLifeYears", rs.getInt("useful_life_years"));
            m.put("depreciationRate", rs.getDouble("depreciation_rate"));
            m.put("periodDepreciation", rs.getDouble("period_depreciation"));
            m.put("accumulatedDepreciation", rs.getDouble("accumulated_depreciation"));
            m.put("netBookValue", rs.getDouble("net_book_value"));
            m.put("status", rs.getString("status"));
            m.put("calculatedAt", rs.getString("calc_at"));
            return m;
        }).list();
    }
}

