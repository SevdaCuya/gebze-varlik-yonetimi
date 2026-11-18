package tr.gov.gebze.varlik.report;

import java.util.List;

public record CustomReportRequest(
        List<String> columns,
        Long departmentId,
        Long categoryId,
        String status,
        String q,
        String dateFrom,
        String dateTo,
        Double minCost,
        Double maxCost,
        String sortBy,
        String sortOrder
) {}
