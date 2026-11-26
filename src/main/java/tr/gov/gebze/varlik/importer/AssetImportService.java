package tr.gov.gebze.varlik.importer;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.security.SecurityAuditService;

/**
 * FAZ F1: Belediyenin Kendi Taşınır/Varlık Listesini Yükleyip Test Edebileceği
 * Excel / CSV İçe Aktarma Sihirbazı Motoru (Önizleme / Dry-Run ve Canlı Aktarım Destekli).
 */
@Service
public class AssetImportService {

    private static final Logger log = LoggerFactory.getLogger(AssetImportService.class);

    private final JdbcClient jdbcClient;
    private final SecurityAuditService securityAuditService;

    public AssetImportService(JdbcClient jdbcClient, SecurityAuditService securityAuditService) {
        this.jdbcClient = jdbcClient;
        this.securityAuditService = securityAuditService;
    }

    public record RowError(int rowNumber, String field, String errorDetail) {}

    public record ImportPreviewResult(
            int totalRows,
            int validRows,
            int invalidRows,
            List<RowError> errors,
            List<Map<String, Object>> sampleRows
    ) {}

    public record ImportExecutionResult(
            boolean success,
            int totalProcessed,
            int insertedCount,
            int skippedCount,
            List<RowError> errors,
            String message
    ) {}

    /**
     * CSV satırlarını parse eder ve dry-run denetimi yapar (veritabanına yazmaz).
     */
    public ImportPreviewResult previewAndValidate(InputStream inputStream) {
        List<Map<String, String>> parsedRows = parseCsv(inputStream);
        Set<String> validLeafTifCodes = loadValidLeafTifCodes();
        Set<String> existingBarcodes = loadExistingBarcodes();

        List<RowError> errors = new ArrayList<>();
        List<Map<String, Object>> samples = new ArrayList<>();
        int validCount = 0;
        int rowIdx = 1; // Başlık satırı sonrası 1

        Set<String> fileBarcodes = new HashSet<>();

        for (Map<String, String> row : parsedRows) {
            rowIdx++;
            boolean rowValid = true;

            String name = row.getOrDefault("name", row.getOrDefault("ad", "")).trim();
            String tifCode = row.getOrDefault("tif_code", row.getOrDefault("tif_kodu", "")).trim();
            String barcode = row.getOrDefault("barcode", row.getOrDefault("barkod", "")).trim();
            String costStr = row.getOrDefault("cost", row.getOrDefault("maliyet", "0")).trim();

            if (name.isBlank()) {
                errors.add(new RowError(rowIdx, "name", "Varlık adı zorunludur."));
                rowValid = false;
            }

            if (tifCode.isBlank()) {
                errors.add(new RowError(rowIdx, "tif_code", "TİF kodu zorunludur."));
                rowValid = false;
            } else if (!validLeafTifCodes.contains(tifCode)) {
                errors.add(new RowError(rowIdx, "tif_code", "TİF kodu '" + tifCode + "' resmi kod tablosunda bulunamadı veya yaprak düzeyde (is_leaf = 1) değil."));
                rowValid = false;
            }

            if (!barcode.isBlank()) {
                if (existingBarcodes.contains(barcode)) {
                    errors.add(new RowError(rowIdx, "barcode", "Barkod '" + barcode + "' sistemde zaten kayıtlı."));
                    rowValid = false;
                } else if (!fileBarcodes.add(barcode)) {
                    errors.add(new RowError(rowIdx, "barcode", "Barkod '" + barcode + "' yükleme dosyası içinde mükerrer."));
                    rowValid = false;
                }
            }

            try {
                double cost = Double.parseDouble(costStr.replace(",", "."));
                if (cost < 0) {
                    errors.add(new RowError(rowIdx, "cost", "Maliyet negatif olamaz: " + cost));
                    rowValid = false;
                }
            } catch (NumberFormatException nfe) {
                errors.add(new RowError(rowIdx, "cost", "Geçersiz maliyet sayı formatı: " + costStr));
                rowValid = false;
            }

            if (rowValid) {
                validCount++;
            }

            if (samples.size() < 20) {
                Map<String, Object> sample = new LinkedHashMap<>();
                sample.put("rowNumber", rowIdx);
                sample.put("name", name);
                sample.put("tifCode", tifCode);
                sample.put("barcode", barcode);
                sample.put("cost", costStr);
                sample.put("status", rowValid ? "GEÇERLİ" : "HATALI");
                samples.add(sample);
            }
        }

        return new ImportPreviewResult(parsedRows.size(), validCount, errors.size(), errors, samples);
    }

    /**
     * CSV verisini canlı olarak transaction içinde veritabanına aktarır.
     * rollbackOnError=true ise tek bir hata durumunda tüm aktarımı iptal eder.
     */
    @Transactional
    public ImportExecutionResult executeImport(InputStream inputStream, boolean rollbackOnError, String actorName) {
        ImportPreviewResult preview = previewAndValidate(inputStream);

        if (rollbackOnError && !preview.errors().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, String.format(
                    "İçe aktarma iptal edildi (Rollback): Dosyada %d adet doğrulama hatası tespit edildi. İlk hata: [Satır %d] %s",
                    preview.errors().size(),
                    preview.errors().get(0).rowNumber(),
                    preview.errors().get(0).errorDetail()
            ));
        }

        // Yeniden oku ve geçerli satırları ekle
        List<Map<String, String>> parsedRows = parseCsv(inputStream);
        Set<String> validLeafTifCodes = loadValidLeafTifCodes();
        Set<String> existingBarcodes = loadExistingBarcodes();

        int inserted = 0;
        int skipped = 0;
        int rowIdx = 1;

        for (Map<String, String> row : parsedRows) {
            rowIdx++;
            String name = row.getOrDefault("name", row.getOrDefault("ad", "")).trim();
            String tifCode = row.getOrDefault("tif_code", row.getOrDefault("tif_kodu", "")).trim();
            String barcode = row.getOrDefault("barcode", row.getOrDefault("barkod", "")).trim();
            String category = row.getOrDefault("category", row.getOrDefault("kategori", "Taşınır")).trim();
            String unit = row.getOrDefault("unit", row.getOrDefault("birim", "Destek Hizmetleri")).trim();
            String location = row.getOrDefault("location", row.getOrDefault("konum", "Merkez")).trim();
            String costStr = row.getOrDefault("cost", row.getOrDefault("maliyet", "0")).trim();

            if (name.isBlank() || tifCode.isBlank() || !validLeafTifCodes.contains(tifCode)) {
                skipped++;
                continue;
            }

            if (!barcode.isBlank() && existingBarcodes.contains(barcode)) {
                skipped++;
                continue;
            }

            double cost = 0.0;
            try {
                cost = Double.parseDouble(costStr.replace(",", "."));
            } catch (Exception ignored) {}

            String code = String.format("GBZ-IMP-%05d", (System.currentTimeMillis() + inserted) % 1000000);
            if (barcode.isBlank()) {
                barcode = "BAR-" + code;
            }

            jdbcClient.sql("""
                INSERT INTO assets (
                    code, barcode, name, category, tif_code,
                    acquisition_date, acquisition_cost, estimated_value, accumulated_depreciation,
                    net_book_value, unit_name, location_info, status, lifecycle_status,
                    is_active, is_deleted, updated_at
                ) VALUES (
                    :code, :barcode, :name, :cat, :tif,
                    CURRENT_DATE, :cost, :cost, 0.00,
                    :cost, :unit, :loc, 'Depoda', 'KAYDEDILDI',
                    1, 0, CURRENT_TIMESTAMP
                )
            """)
            .param("code", code)
            .param("barcode", barcode)
            .param("name", name)
            .param("cat", category)
            .param("tif", tifCode)
            .param("cost", cost)
            .param("unit", unit)
            .param("loc", location)
            .update();

            existingBarcodes.add(barcode);
            inserted++;
        }

        securityAuditService.logAction(
                "ASSET_BATCH_IMPORTED", "ASSET_BATCH", "COUNT_" + inserted,
                actorName, actorName, SecurityAuditService.resolveCurrentClientIp(),
                String.format("Belediye taşınır içe aktarım sihirbazı çalıştırıldı. Eklenen: %d, Atlanan: %d", inserted, skipped)
        );

        return new ImportExecutionResult(
                true, parsedRows.size(), inserted, skipped, preview.errors(),
                String.format("İçe aktarım tamamlandı: %d varlık başarıyla kaydedildi, %d satır atlandı.", inserted, skipped)
        );
    }

    private List<Map<String, String>> parseCsv(InputStream is) {
        List<Map<String, String>> rows = new ArrayList<>();
        try {
            if (is.markSupported()) {
                is.reset();
            }
        } catch (Exception ignored) {}

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
            String headerLine = reader.readLine();
            if (headerLine == null) {
                return rows;
            }

            String delimiter = headerLine.contains(";") ? ";" : ",";
            String[] headers = headerLine.split(delimiter);
            for (int i = 0; i < headers.length; i++) {
                headers[i] = headers[i].trim().replace("\"", "").toLowerCase(Locale.ROOT);
            }

            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank()) continue;
                String[] parts = line.split(delimiter, -1);
                Map<String, String> row = new LinkedHashMap<>();
                for (int i = 0; i < headers.length && i < parts.length; i++) {
                    row.put(headers[i], parts[i].trim().replace("\"", ""));
                }
                rows.add(row);
            }
        } catch (Exception ex) {
            log.error("CSV parse hatası: {}", ex.getMessage());
        }
        return rows;
    }

    private Set<String> loadValidLeafTifCodes() {
        return new HashSet<>(
                jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 1").query(String.class).list()
        );
    }

    private Set<String> loadExistingBarcodes() {
        return new HashSet<>(
                jdbcClient.sql("SELECT barcode FROM assets WHERE barcode IS NOT NULL AND is_deleted = 0").query(String.class).list()
        );
    }
}
