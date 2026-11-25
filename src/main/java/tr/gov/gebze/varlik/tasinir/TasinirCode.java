package tr.gov.gebze.varlik.tasinir;

public record TasinirCode(
        Long id,
        String fullCode,
        String parentCode,
        String accountCode,
        String accountGroup,
        Integer levelDepth,
        String level1Code,
        String level2Code,
        String level3Code,
        String level4Code,
        String level5Code,
        String name,
        String fullPath,
        Boolean isLeaf
) {}
