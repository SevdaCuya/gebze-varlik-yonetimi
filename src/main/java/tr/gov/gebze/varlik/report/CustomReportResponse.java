package tr.gov.gebze.varlik.report;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public record CustomReportResponse(
        int totalCount,
        BigDecimal totalCost,
        BigDecimal totalNetBookValue,
        List<String> columns,
        List<Map<String, Object>> rows
) {}
