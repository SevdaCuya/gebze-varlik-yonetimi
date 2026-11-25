package tr.gov.gebze.varlik.tasinir;

import java.util.List;

public record TasinirCodeSummary(
        long totalCount,
        long leafCount,
        List<AccountGroupCount> groups
) {
    public record AccountGroupCount(
            String accountCode,
            String accountGroup,
            long totalCount,
            long leafCount
    ) {}
}
