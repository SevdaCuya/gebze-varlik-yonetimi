package tr.gov.gebze.varlik.depreciation;

import java.util.List;
import java.util.Map;

public record StockValuationItem(
        Long stockItemId,
        String itemCode,
        String itemName,
        String unit,
        Double totalQuantity,
        Double fifoTotalValue,
        Double fifoUnitCost,
        Double wacTotalValue,
        Double wacUnitCost,
        Double valueDifference,
        List<Map<String, Object>> lotBreakdown
) {}
