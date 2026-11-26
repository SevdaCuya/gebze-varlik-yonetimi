package tr.gov.gebze.varlik.depreciation;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tr.gov.gebze.varlik.common.ApiException;

@Service
public class DepreciationCalculationService {

    private final JdbcClient jdbcClient;

    public DepreciationCalculationService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /**
     * VUK 320 ve Kamu Muhasebesi standartlarına göre binek taşıt olup olmadığını belirler.
     */
    public boolean isPassengerVehicle(String tifCode, String category, String assetName) {
        if (tifCode != null && (tifCode.startsWith("254.01") || tifCode.startsWith("254.02"))) {
            return true;
        }
        String combined = ((category != null ? category : "") + " " + (assetName != null ? assetName : "")).toLowerCase(Locale.ROOT);
        return combined.contains("binek") || combined.contains("otomobil") || combined.contains("sedan") || combined.contains("suv");
    }

    /**
     * Kategori bazlı standart faydalı ömür yılı belirleme
     */
    public int resolveUsefulLifeYears(String tifCode, String category) {
        if (tifCode != null) {
            if (tifCode.startsWith("254")) return 8; // Taşıtlar (8 yıl)
            if (tifCode.startsWith("253")) return 10; // Tesis, Makine ve Cihazlar (10 yıl)
            if (tifCode.startsWith("255.01") || tifCode.startsWith("255.02")) return 4; // Bilişim ve Büro Makineleri (4 yıl)
            if (tifCode.startsWith("255.03")) return 10; // Mobilya ve Mefruşat (10 yıl)
        }
        if (category != null) {
            String lower = category.toLowerCase(Locale.ROOT);
            if (lower.contains("bilişim") || lower.contains("elektronik") || lower.contains("bilgisayar")) return 4;
            if (lower.contains("araç") || lower.contains("taşıt") || lower.contains("otomobil")) return 8;
            if (lower.contains("mobilya") || lower.contains("büro")) return 10;
            if (lower.contains("makine") || lower.contains("cihaz")) return 10;
        }
        return 5; // Varsayılan genel faydalı ömür
    }

    /**
     * Tekil varlık için yaşam döngüsü boyunca periyodik amortisman cetveli hesaplar (Kıst / Normal).
     */
    public List<AssetDepreciationSchedule> calculateLifetimeSchedule(Long assetId) {
        var assetMap = jdbcClient.sql("""
            SELECT id, code, name, category, tif_code, acquisition_date,
                   COALESCE(acquisition_cost, 0) AS acquisition_cost,
                   COALESCE(value_increase_cost, 0) AS value_increase_cost,
                   COALESCE(revaluation_amount, 0) AS revaluation_amount
            FROM assets
            WHERE id = ? AND is_deleted = 0
        """)
        .param(assetId)
        .query((rs, rn) -> Map.of(
                "id", rs.getLong("id"),
                "code", rs.getString("code"),
                "name", rs.getString("name"),
                "category", rs.getString("category") != null ? rs.getString("category") : "",
                "tifCode", rs.getString("tif_code") != null ? rs.getString("tif_code") : "",
                "acqDate", rs.getDate("acquisition_date") != null ? rs.getDate("acquisition_date").toLocalDate() : LocalDate.of(2025, 1, 1),
                "acqCost", rs.getDouble("acquisition_cost"),
                "valInc", rs.getDouble("value_increase_cost"),
                "reval", rs.getDouble("revaluation_amount")
        ))
        .optional()
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Varlık bulunamadı (ID: " + assetId + ")."));

        String tifCode = (String) assetMap.get("tifCode");
        String category = (String) assetMap.get("category");
        String name = (String) assetMap.get("name");
        LocalDate acqDate = (LocalDate) assetMap.get("acqDate");
        double baseCost = (Double) assetMap.get("acqCost") + (Double) assetMap.get("valInc") + (Double) assetMap.get("reval");

        int usefulLife = resolveUsefulLifeYears(tifCode, category);
        boolean isProRata = isPassengerVehicle(tifCode, category, name);
        String method = isProRata ? "KIST" : "DOGRUSAL";
        double deprRate = Math.round((100.0 / usefulLife) * 100.0) / 100.0;

        List<AssetDepreciationSchedule> schedules = new ArrayList<>();
        int startYear = acqDate.getYear();
        int acqMonth = acqDate.getMonthValue();
        int remainingMonthsFirstYear = 12 - acqMonth + 1; // Edinildiği ay dahil yıl sonuna kadar

        double standardAnnualDepr = Math.round((baseCost / usefulLife) * 100.0) / 100.0;
        double firstYearDepr = isProRata
                ? Math.round((standardAnnualDepr * (remainingMonthsFirstYear / 12.0)) * 100.0) / 100.0
                : standardAnnualDepr;

        double carriedDeferredDepr = isProRata
                ? Math.round((standardAnnualDepr - firstYearDepr) * 100.0) / 100.0
                : 0.0;

        double runningAccumulated = 0.0;
        int totalScheduleYears = isProRata && carriedDeferredDepr > 0 ? usefulLife + 1 : usefulLife;

        for (int i = 0; i < totalScheduleYears; i++) {
            int curYear = startYear + i;
            double curPeriodDepr;
            int activeMonths = 12;

            if (i == 0) {
                curPeriodDepr = firstYearDepr;
                activeMonths = isProRata ? remainingMonthsFirstYear : 12;
            } else if (i == totalScheduleYears - 1 && isProRata && carriedDeferredDepr > 0) {
                // Kıst amortismanda son yıl ayrılmayan bakiye eklenir
                curPeriodDepr = carriedDeferredDepr;
                activeMonths = 12 - remainingMonthsFirstYear;
            } else {
                curPeriodDepr = standardAnnualDepr;
            }

            // Kümülatif maliyeti aşamaz
            if (runningAccumulated + curPeriodDepr > baseCost) {
                curPeriodDepr = Math.max(0, Math.round((baseCost - runningAccumulated) * 100.0) / 100.0);
            }

            runningAccumulated = Math.round((runningAccumulated + curPeriodDepr) * 100.0) / 100.0;
            double curNbv = Math.max(0, Math.round((baseCost - runningAccumulated) * 100.0) / 100.0);

            schedules.add(new AssetDepreciationSchedule(
                    null,
                    (Long) assetMap.get("id"),
                    (String) assetMap.get("code"),
                    (String) assetMap.get("name"),
                    curYear,
                    "YILLIK",
                    1,
                    method,
                    isProRata,
                    activeMonths,
                    baseCost,
                    usefulLife,
                    deprRate,
                    curPeriodDepr,
                    runningAccumulated,
                    curNbv,
                    "HESAPLANDI",
                    OffsetDateTime.now(),
                    "SİSTEM"
            ));
        }

        return schedules;
    }

    /**
     * İlgili mali yıl için amortisman çalıştırma (Toplu) ve veritabanına işleme
     */
    @Transactional
    public Map<String, Object> runAndPostDepreciationForYear(int fiscalYear, String actorUsername) {
        return runAndPostDepreciationForYear(fiscalYear, null, actorUsername);
    }

    /**
     * İlgili mali yıl için amortisman çalıştırma (Toplu veya tekil varlık) ve veritabanına işleme
     */
    @Transactional
    public Map<String, Object> runAndPostDepreciationForYear(int fiscalYear, Long targetAssetId, String actorUsername) {
        // 1. Kapalı dönem kontrolü
        Integer isClosed = jdbcClient.sql("SELECT is_closed FROM fiscal_periods WHERE fiscal_year = ? AND ROWNUM = 1")
                .param(fiscalYear)
                .query(Integer.class)
                .optional()
                .orElse(0);
        if (isClosed != null && isClosed == 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mali Hata (5018): " + fiscalYear + " mali yılı kapatılmıştır. Kapalı döneme amortisman kaydı üretilemez.");
        }

        // 2. Aktif varlıkları çek
        List<Long> assetIds;
        if (targetAssetId != null) {
            assetIds = List.of(targetAssetId);
        } else {
            assetIds = jdbcClient.sql("""
                SELECT id FROM assets
                WHERE is_deleted = 0 AND is_active = 1
                  AND EXTRACT(YEAR FROM acquisition_date) <= :fYear
                  AND net_book_value > 0
                FETCH FIRST 500 ROWS ONLY
            """).param("fYear", fiscalYear).query(Long.class).list();
        }

        int insertedCount = 0;
        double totalDeprPosted = 0.0;

        for (Long aid : assetIds) {
            List<AssetDepreciationSchedule> sched = calculateLifetimeSchedule(aid);
            var yearSchedOpt = sched.stream().filter(s -> s.fiscalYear() == fiscalYear).findFirst();

            if (yearSchedOpt.isPresent()) {
                AssetDepreciationSchedule s = yearSchedOpt.get();

                jdbcClient.sql("""
                    MERGE INTO asset_depreciation_schedules t
                    USING (
                        SELECT :aid AS asset_id, :fYear AS fiscal_year, :ptype AS period_type, :pno AS period_no
                        FROM dual
                    ) s ON (t.asset_id = s.asset_id AND t.fiscal_year = s.fiscal_year AND t.period_type = s.period_type AND t.period_no = s.period_no)
                    WHEN MATCHED THEN
                        UPDATE SET
                            period_depreciation = :depr,
                            accumulated_depreciation = :accum,
                            net_book_value = :nbv,
                            status = 'YEVMİYELENDİ',
                            calculated_at = CURRENT_TIMESTAMP
                    WHEN NOT MATCHED THEN
                        INSERT (
                            asset_id, fiscal_year, period_type, period_no, depreciation_method,
                            is_pro_rata, pro_rata_months, gross_book_value, useful_life_years,
                            depreciation_rate, period_depreciation, accumulated_depreciation,
                            net_book_value, status, calculated_at, calculated_by
                        ) VALUES (
                            :aid, :fYear, :ptype, :pno, :method,
                            :isPro, :pMonths, :gross, :life,
                            :rate, :depr, :accum,
                            :nbv, 'YEVMİYELENDİ', CURRENT_TIMESTAMP, :user
                        )
                """)
                .param("aid", aid)
                .param("fYear", fiscalYear)
                .param("ptype", s.periodType())
                .param("pno", s.periodNo())
                .param("method", s.depreciationMethod())
                .param("isPro", s.isProRata() ? 1 : 0)
                .param("pMonths", s.proRataMonths())
                .param("gross", s.grossBookValue())
                .param("life", s.usefulLifeYears())
                .param("rate", s.depreciationRate())
                .param("depr", s.periodDepreciation())
                .param("accum", s.accumulatedDepreciation())
                .param("nbv", s.netBookValue())
                .param("user", actorUsername != null ? actorUsername : "Sistem Yetkilisi")
                .update();

                // assets tablosundaki birikmiş amortismanı senkronize et
                jdbcClient.sql("""
                    UPDATE assets
                    SET accumulated_depreciation = :accum
                    WHERE id = :aid
                """)
                .param("accum", s.accumulatedDepreciation())
                .param("aid", aid)
                .update();

                insertedCount++;
                totalDeprPosted += s.periodDepreciation();
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("fiscalYear", fiscalYear);
        res.put("processedAssetCount", insertedCount);
        res.put("totalPeriodDepreciation", Math.round(totalDeprPosted * 100.0) / 100.0);
        res.put("status", "SUCCESS");
        return res;
    }

    /**
     * Ambar / Stok değerleme: FIFO vs WAC (Ağırlıklı Ortalama Maliyet) karşılaştırması
     */
    public StockValuationItem calculateStockValuation(Long stockItemId) {
        var itemOpt = jdbcClient.sql("""
            SELECT id, item_code, item_name, unit, current_quantity, weighted_avg_cost
            FROM stock_items
            WHERE id = ? AND is_deleted = 0
        """)
        .param(stockItemId)
        .query((rs, rn) -> Map.of(
                "id", rs.getLong("id"),
                "code", rs.getString("item_code"),
                "name", rs.getString("item_name"),
                "unit", rs.getString("unit"),
                "qty", rs.getDouble("current_quantity"),
                "wac", rs.getDouble("weighted_avg_cost")
        ))
        .optional()
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Stok kalemi bulunamadı (ID: " + stockItemId + ")."));

        double currentQty = (Double) itemOpt.get("qty");
        double wacCost = (Double) itemOpt.get("wac");

        // Lotları sıralı çek (FIFO için en eski girişten itibaren)
        List<Map<String, Object>> lots = jdbcClient.sql("""
            SELECT id, lot_no, tif_no, remaining_qty, unit_cost,
                   TO_CHAR(received_at, 'YYYY-MM-DD HH24:MI') AS rec_date
            FROM stock_lots
            WHERE stock_item_id = ? AND remaining_qty > 0
            ORDER BY received_at ASC, id ASC
        """)
        .param(stockItemId)
        .query((rs, rn) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("lotNo", rs.getString("lot_no"));
            m.put("tifNo", rs.getString("tif_no"));
            m.put("remainingQty", rs.getDouble("remaining_qty"));
            m.put("unitCost", rs.getDouble("unit_cost"));
            m.put("receivedAt", rs.getString("rec_date"));
            return m;
        })
        .list();

        double fifoTotalVal = 0.0;
        double remainingToEval = currentQty;

        for (Map<String, Object> lot : lots) {
            double lotRemaining = (Double) lot.get("remainingQty");
            double lotCost = (Double) lot.get("unitCost");
            double qtyToTake = Math.min(remainingToEval, lotRemaining);
            fifoTotalVal += qtyToTake * lotCost;
            remainingToEval -= qtyToTake;
            if (remainingToEval <= 0) break;
        }

        // Eğer lotlarda bakiye kalmadıysa WAC ile tamamla
        if (remainingToEval > 0) {
            fifoTotalVal += remainingToEval * wacCost;
        }

        fifoTotalVal = Math.round(fifoTotalVal * 100.0) / 100.0;
        double fifoUnit = currentQty > 0 ? Math.round((fifoTotalVal / currentQty) * 100.0) / 100.0 : wacCost;

        double wacTotalVal = Math.round((currentQty * wacCost) * 100.0) / 100.0;
        double diff = Math.round((fifoTotalVal - wacTotalVal) * 100.0) / 100.0;

        return new StockValuationItem(
                (Long) itemOpt.get("id"),
                (String) itemOpt.get("code"),
                (String) itemOpt.get("name"),
                (String) itemOpt.get("unit"),
                currentQty,
                fifoTotalVal,
                fifoUnit,
                wacTotalVal,
                wacCost,
                diff,
                lots
        );
    }
}

