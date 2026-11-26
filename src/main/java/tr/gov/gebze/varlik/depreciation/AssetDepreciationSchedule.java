package tr.gov.gebze.varlik.depreciation;

import java.time.OffsetDateTime;

public record AssetDepreciationSchedule(
        Long id,
        Long assetId,
        String assetCode,
        String assetName,
        Integer fiscalYear,
        String periodType,
        Integer periodNo,
        String depreciationMethod,
        Boolean isProRata,
        Integer proRataMonths,
        Double grossBookValue,
        Integer usefulLifeYears,
        Double depreciationRate,
        Double periodDepreciation,
        Double accumulatedDepreciation,
        Double netBookValue,
        String status,
        OffsetDateTime calculatedAt,
        String calculatedBy
) {}
