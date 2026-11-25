package tr.gov.gebze.varlik.tasinir;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

@Component
public class TasinirCodeSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(TasinirCodeSeeder.class);
    private static final String RESOURCE_PATH = "data/guncel-tasinir-kod-listesi.xls";

    private final TasinirCodeRepository repository;

    public TasinirCodeSeeder(TasinirCodeRepository repository) {
        this.repository = repository;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            long existing = repository.count();
            if (existing > 0) {
                log.info("[TAŞINIR KODLARI] Veritabanında {} adet resmi taşınır kodu mevcut, aktarım atlandı.", existing);
                return;
            }

            ClassPathResource resource = new ClassPathResource(RESOURCE_PATH);
            if (!resource.exists()) {
                log.warn("[TAŞINIR KODLARI] Kaynak Excel dosyası bulunamadı: {}", RESOURCE_PATH);
                return;
            }

            long start = System.currentTimeMillis();
            List<TasinirCode> parsed = parseExcel(resource.getInputStream());
            if (parsed.isEmpty()) {
                log.warn("[TAŞINIR KODLARI] Excel dosyasından geçerli satır okunamadı.");
                return;
            }

            // 500'lü paketler halinde Oracle 23ai'ye aktar
            int batchSize = 500;
            for (int i = 0; i < parsed.size(); i += batchSize) {
                int end = Math.min(i + batchSize, parsed.size());
                repository.batchInsert(parsed.subList(i, end));
            }

            log.info("[TAŞINIR KODLARI] Resmi Taşınır Kod Listesi başarıyla yüklendi: {} kayıt ({} ms).",
                    parsed.size(), System.currentTimeMillis() - start);
        } catch (Exception e) {
            log.error("[TAŞINIR KODLARI] Excel aktarımında hata oluştu: {}", e.getMessage(), e);
        }
    }

    private List<TasinirCode> parseExcel(InputStream inputStream) throws Exception {
        Map<String, RawRow> uniqueByCode = new LinkedHashMap<>();
        DataFormatter fmt = new DataFormatter();

        try (Workbook wb = WorkbookFactory.create(inputStream)) {
            Sheet sheet = wb.getSheetAt(0); // Sheet 0: TÜMÜ
            for (int r = 2; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;

                String acc = cleanCode(fmt.formatCellValue(row.getCell(0)));
                if (!acc.matches("\\d{3}")) {
                    continue; // Grup başlığı ("A- TÜKETİM MALZEMELERİ" vb.) veya boş satır
                }

                String l1 = cleanLevel(fmt.formatCellValue(row.getCell(1)));
                String l2 = cleanLevel(fmt.formatCellValue(row.getCell(2)));
                String l3 = cleanLevel(fmt.formatCellValue(row.getCell(3)));
                String l4 = cleanLevel(fmt.formatCellValue(row.getCell(4)));
                String l5 = cleanLevel(fmt.formatCellValue(row.getCell(5)));
                String name = fmt.formatCellValue(row.getCell(6)).trim().replaceAll("\\s+", " ");
                if (name.isEmpty()) continue;

                List<String> parts = new ArrayList<>();
                parts.add(acc);
                if (l1 != null) parts.add(l1);
                if (l2 != null) parts.add(l2);
                if (l3 != null) parts.add(l3);
                if (l4 != null) parts.add(l4);
                if (l5 != null) parts.add(l5);

                String fullCode = String.join(".", parts);
                String parentCode = parts.size() > 1
                        ? String.join(".", parts.subList(0, parts.size() - 1))
                        : null;
                int levelDepth = parts.size() - 1;

                uniqueByCode.putIfAbsent(fullCode, new RawRow(
                        fullCode, parentCode, acc, resolveAccountGroup(acc), levelDepth,
                        l1, l2, l3, l4, l5, truncate(name, 295)
                ));
            }
        }

        // Hangi kodların alt çocuğu olduğunu tespit et (isLeaf hesabı için)
        Set<String> parentCodes = new HashSet<>();
        Map<String, String> nameByCode = new HashMap<>();
        for (RawRow rr : uniqueByCode.values()) {
            nameByCode.put(rr.fullCode, rr.name);
            if (rr.parentCode != null) {
                parentCodes.add(rr.parentCode);
            }
        }

        List<TasinirCode> result = new ArrayList<>(uniqueByCode.size());
        for (RawRow rr : uniqueByCode.values()) {
            String fullPath = buildFullPath(rr.fullCode, nameByCode);
            boolean isLeaf = !parentCodes.contains(rr.fullCode);
            result.add(new TasinirCode(
                    null,
                    rr.fullCode,
                    rr.parentCode,
                    rr.accountCode,
                    rr.accountGroup,
                    rr.levelDepth,
                    rr.l1,
                    rr.l2,
                    rr.l3,
                    rr.l4,
                    rr.l5,
                    rr.name,
                    truncate(fullPath, 1180),
                    isLeaf
            ));
        }
        return result;
    }

    private String buildFullPath(String fullCode, Map<String, String> nameByCode) {
        String[] segments = fullCode.split("\\.");
        List<String> names = new ArrayList<>();
        StringBuilder acc = new StringBuilder();
        for (int i = 0; i < segments.length; i++) {
            if (i > 0) acc.append('.');
            acc.append(segments[i]);
            String n = nameByCode.get(acc.toString());
            if (n != null && !n.isBlank()) {
                names.add(n);
            }
        }
        return String.join(" › ", names);
    }

    private String resolveAccountGroup(String accountCode) {
        return switch (accountCode) {
            case "150" -> "150 - İlk Madde ve Malzemeler (Tüketim)";
            case "253" -> "253 - Tesis, Makine ve Cihazlar";
            case "254" -> "254 - Taşıtlar";
            case "255" -> "255 - Demirbaşlar";
            default -> accountCode + " - Diğer Taşınır Hesabı";
        };
    }

    private String cleanCode(String raw) {
        if (raw == null) return "";
        return raw.trim().replaceAll("\\.0$", "");
    }

    private String cleanLevel(String raw) {
        if (raw == null) return null;
        String t = raw.trim().replaceAll("\\.0$", "");
        if (t.isEmpty()) return null;
        if (t.matches("\\d")) {
            return "0" + t;
        }
        return t;
    }

    private String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }

    private record RawRow(
            String fullCode,
            String parentCode,
            String accountCode,
            String accountGroup,
            int levelDepth,
            String l1,
            String l2,
            String l3,
            String l4,
            String l5,
            String name
    ) {}
}
