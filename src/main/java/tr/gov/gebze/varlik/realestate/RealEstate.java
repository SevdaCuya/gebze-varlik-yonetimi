package tr.gov.gebze.varlik.realestate;

import java.math.BigDecimal;

public record RealEstate(
        Long id,
        String code,
        String name,
        String propertyType,
        String neighborhood,
        String blockNumber,
        String parcelNumber,
        BigDecimal areaSqm,
        String zoningStatus,
        String ownershipStatus,
        String deedVolumePage,
        Long departmentId,
        String departmentName,
        String allocationUnit,
        String allocationDate,
        Integer isLeased,
        String tenantName,
        String leaseContractNo,
        String leaseStartDate,
        String leaseEndDate,
        BigDecimal monthlyRentAmount,
        BigDecimal annualRentAmount,
        BigDecimal rentIncreaseRate,
        String ecrimisilStatus,
        BigDecimal estimatedValue,
        String notes,
        String cadastreStatus,
        String cadastreVerifiedAt,
        String documentFileUrl,
        BigDecimal cpiIncreaseRate,
        BigDecimal lastEcrimisilAmount,
        String lastEcrimisilDate,
        Integer isActive,
        String createdAt,
        String createdBy
) {
}
