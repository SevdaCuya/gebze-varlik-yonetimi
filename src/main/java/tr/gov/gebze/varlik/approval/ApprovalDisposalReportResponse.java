package tr.gov.gebze.varlik.approval;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record ApprovalDisposalReportResponse(
        Long approvalId,
        String reportNumber,
        String requestType,
        String requestTypeLabel,
        OffsetDateTime requestDate,
        OffsetDateTime decisionDate,
        String status,
        String justification,
        String notes,

        // Varlık Detayları
        Long assetId,
        String assetCode,
        String assetName,
        String categoryName,
        String accountCode,
        String barcode,
        String serialNumber,
        String brand,
        String model,
        LocalDate acquisitionDate,
        BigDecimal acquisitionCost,
        BigDecimal accumulatedDepreciation,
        BigDecimal netBookValue,
        Integer usefulLifeYears,

        // Kurumsal Bilgiler
        String institutionName,
        String departmentName,

        // Komisyon ve İmza Alanları
        String requesterName,
        String requesterTitle,
        String technicalMemberName,
        String technicalMemberTitle,
        String approverName,
        String approverTitle,

        // Zorunlu Taslak Hukuki Dipnot
        String legalDisclaimer
) {
}
