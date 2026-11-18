package tr.gov.gebze.varlik.report;

public record CustomReportView(
        Long id,
        String viewName,
        String description,
        String selectedColumns,
        String filterCriteria,
        String createdBy,
        boolean isPublic,
        String createdAt,
        String updatedAt
) {}
