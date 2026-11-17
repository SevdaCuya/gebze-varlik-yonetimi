package tr.gov.gebze.varlik.enterprise;

import java.util.List;

public record DataQualityReport(
        int totalAssets,
        int qualityScore,
        int totalIssues,
        int missingSerialNumberCount,
        int unassignedActiveCount,
        int duplicateSerialCount,
        int zeroCostCount,
        int missingLocationCount,
        int missingCategoryCount,
        List<DataQualityIssueItem> issues
) {
    public record DataQualityIssueItem(
            Long assetId,
            String assetCode,
            String assetName,
            String issueType,
            String issueSeverity,
            String description,
            String departmentName
    ) {}
}
