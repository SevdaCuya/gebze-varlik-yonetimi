package tr.gov.gebze.varlik.realestate;

import java.math.BigDecimal;

public record RealEstateRequest(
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
        String documentFileUrl,
        BigDecimal cpiIncreaseRate,
        BigDecimal lastEcrimisilAmount,
        String lastEcrimisilDate
) {
    public RealEstateRequest(
            String code, String name, String propertyType, String neighborhood,
            String blockNumber, String parcelNumber, BigDecimal areaSqm,
            String zoningStatus, String ownershipStatus, String deedVolumePage,
            Long departmentId, String allocationUnit, String allocationDate,
            Integer isLeased, String tenantName, String leaseContractNo,
            String leaseStartDate, String leaseEndDate, BigDecimal monthlyRentAmount,
            BigDecimal annualRentAmount, BigDecimal rentIncreaseRate,
            String ecrimisilStatus, BigDecimal estimatedValue, String notes
    ) {
        this(
                code, name, propertyType, neighborhood, blockNumber, parcelNumber,
                areaSqm, zoningStatus, ownershipStatus, deedVolumePage, departmentId,
                allocationUnit, allocationDate, isLeased, tenantName, leaseContractNo,
                leaseStartDate, leaseEndDate, monthlyRentAmount, annualRentAmount,
                rentIncreaseRate, ecrimisilStatus, estimatedValue, notes,
                "DOGRULANMADI", null, null, null, null
        );
    }
}
