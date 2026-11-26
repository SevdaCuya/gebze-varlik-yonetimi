package tr.gov.gebze.varlik.omis;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Service
public class ExternalReconciliationService {

    private final JdbcClient jdbcClient;

    public ExternalReconciliationService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public record MysAccountRow(
            String accountCode,
            String accountName,
            Double debitTotal,
            Double creditTotal,
            Double netBalance
    ) {}

    public record ReconciliationComparisonItem(
            String accountCode,
            String accountName,
            Double ekysInventoryCost,
            Long ekysAssetCount,
            Double ekysVoucherBalance,
            Double mysReportedBalance,
            Double discrepancyAmount,
            String status, // MUTABIK, FARK_VAR, EKYS_FAZLA, MYS_FAZLA, SADECE_EKYS, SADECE_MYS
            String commentary
    ) {}

    public List<MysAccountRow> parseMysCsv(InputStream inputStream) {
        List<MysAccountRow> rows = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(inputStream, StandardCharsets.UTF_8))) {
            String line;
            boolean headerSkipped = false;
            while ((line = reader.readLine()) != null) {
                line = line.trim();
                if (line.isBlank() || line.startsWith("#")) continue;
                if (!headerSkipped) {
                    headerSkipped = true;
                    if (line.toLowerCase(Locale.ROOT).contains("hesap")) continue;
                }

                String[] parts = line.split("[,;]");
                if (parts.length >= 2) {
                    String code = parts[0].replaceAll("[^0-9.]", "").trim();
                    if (code.length() > 3) {
                        code = code.substring(0, 3);
                    }
                    String name = parts.length > 1 ? parts[1].trim() : "MYS Hesabı " + code;
                    double bal = 0.0;
                    if (parts.length >= 3) {
                        try {
                            bal = Double.parseDouble(parts[parts.length - 1].replace("\"", "").replace(" ", "").replace(",", "."));
                        } catch (Exception ignored) {}
                    }
                    rows.add(new MysAccountRow(code, name, bal, 0.0, bal));
                }
            }
        } catch (Exception e) {
            throw new RuntimeException("MYS Mizan CSV dosyası okunamadı: " + e.getMessage(), e);
        }
        return rows;
    }

    public List<ReconciliationComparisonItem> performReconciliation(List<MysAccountRow> mysAccounts) {
        Map<String, MysAccountRow> mysMap = new LinkedHashMap<>();
        for (MysAccountRow r : mysAccounts) {
            String key = r.accountCode();
            if (key.length() > 3) key = key.substring(0, 3);
            mysMap.merge(key, r, (existing, incoming) -> new MysAccountRow(
                    existing.accountCode(),
                    existing.accountName(),
                    existing.debitTotal() + incoming.debitTotal(),
                    existing.creditTotal() + incoming.creditTotal(),
                    existing.netBalance() + incoming.netBalance()
            ));
        }

        // EKYS Envanter ve Yevmiye toplamlarını çek
        Map<String, Map<String, Object>> ekysData = new LinkedHashMap<>();
        for (String accCode : List.of("150", "253", "254", "255")) {
            Double invCost = jdbcClient.sql("""
                SELECT ROUND(COALESCE(SUM(acquisition_cost), 0), 2)
                FROM assets
                WHERE is_deleted = 0 AND tif_code LIKE :prefix
            """).param("prefix", accCode + "%").query(Double.class).single();

            Long assetCount = jdbcClient.sql("""
                SELECT COUNT(*)
                FROM assets
                WHERE is_deleted = 0 AND tif_code LIKE :prefix
            """).param("prefix", accCode + "%").query(Long.class).single();

            Double voucherBal = jdbcClient.sql("""
                SELECT ROUND(COALESCE(SUM(amount), 0), 2)
                FROM accounting_vouchers
                WHERE voucher_stage IN ('ACILIS_DEVIR', 'TAHAKKUK')
                  AND tif_account_code LIKE :prefix
            """).param("prefix", accCode + "%").query(Double.class).single();

            Map<String, Object> m = new LinkedHashMap<>();
            m.put("invCost", invCost != null ? invCost : 0.0);
            m.put("assetCount", assetCount != null ? assetCount : 0L);
            m.put("voucherBal", voucherBal != null ? voucherBal : 0.0);
            ekysData.put(accCode, m);
        }

        List<ReconciliationComparisonItem> result = new ArrayList<>();
        List<String> allCodes = List.of("150", "253", "254", "255");

        for (String code : allCodes) {
            Map<String, Object> ekys = ekysData.get(code);
            double invCost = (Double) ekys.get("invCost");
            long assetCnt = (Long) ekys.get("assetCount");
            double voucherBal = (Double) ekys.get("voucherBal");

            MysAccountRow mys = mysMap.get(code);
            double mysBal = mys != null ? mys.netBalance() : 0.0;
            String accName = switch (code) {
                case "150" -> "150 - İlk Madde ve Malzemeler";
                case "253" -> "253 - Tesis, Makine ve Cihazlar";
                case "254" -> "254 - Taşıtlar Hesabı";
                case "255" -> "255 - Demirbaşlar Hesabı";
                default -> code + " Hesabı";
            };

            double diff = Math.round((invCost - mysBal) * 100.0) / 100.0;
            String status;
            String commentary;

            if (mys == null) {
                status = "SADECE_EKYS";
                commentary = "MYS mizanında bu hesaba ait kayıt bulunamadı.";
            } else if (Math.abs(diff) < 0.01) {
                status = "MUTABIK";
                commentary = "Sayıştay ve TMY kriterlerine göre taşınır ve muhasebe bakiyeleri tam uyumludur.";
            } else if (diff > 0) {
                status = "EKYS_FAZLA";
                commentary = "EKYS taşınır envanteri MYS mizanından " + diff + " TL fazladır. Muhasebe yevmiye tahakkuku eksik olabilir.";
            } else {
                status = "MYS_FAZLA";
                commentary = "MYS mizanı EKYS taşınır envanterinden " + Math.abs(diff) + " TL fazladır. Girişi yapılmamış TİF olabilir.";
            }

            result.add(new ReconciliationComparisonItem(
                    code, accName, invCost, assetCnt, voucherBal, mysBal, diff, status, commentary
            ));
        }

        return result;
    }
}
