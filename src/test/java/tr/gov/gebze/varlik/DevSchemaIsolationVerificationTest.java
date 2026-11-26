package tr.gov.gebze.varlik;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.*;

/**
 * FAZ A1: Geliştirme Şeması İzolasyonu ve Veri Bütünlüğü Doğrulama Testi.
 * Testlerin izole Pluggable Database (TESTPDB) ortamında çalıştığını ve geliştirme
 * veritabanına (FREEPDB1) hiçbir test kaydının sızmadığını, satır sayılarının
 * tamamen sabit kaldığını kesin olarak doğrular.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("test")
public class DevSchemaIsolationVerificationTest {

    @Autowired
    private JdbcClient jdbcClient;

    @Test
    @DisplayName("A1.1: Testlerin izole TESTPDB ortamında çalıştığının doğrulanması")
    void testExecutionInIsolatedTestPdb() {
        String currentCon = jdbcClient.sql("SELECT SYS_CONTEXT('USERENV', 'CON_NAME') FROM dual")
                .query(String.class)
                .single();

        assertEquals("TESTPDB", currentCon, "Testler mutlaka izole TESTPDB pluggable database ortamında koşmalıdır!");
    }

    @Test
    @DisplayName("A1.2: Test çalıştırmaları sonrasında canlı geliştirme şemasına (FREEPDB1) veri sızmadığının kanıtı")
    void testDevSchemaUnchangedAndZeroLeakage() throws Exception {
        // Canlı geliştirme ortamı (FREEPDB1) doğrudan sorgulanır
        String devUrl = "jdbc:oracle:thin:@//localhost:1521/FREEPDB1";
        try (Connection conn = DriverManager.getConnection(devUrl, "varlik_app", "GebzeVarlik2026");
             Statement stmt = conn.createStatement()) {

            // 1. Canlı şemada TEST-* veya TST-* kalıntısı olmamalıdır
            try (ResultSet rs = stmt.executeQuery("SELECT COUNT(*) FROM assets WHERE code LIKE 'TST-%' OR code LIKE 'TEST-%'")) {
                assertTrue(rs.next());
                assertEquals(0, rs.getInt(1), "Canlı FREEPDB1.assets tablosunda sızmış test kaydı olmamalıdır!");
            }

            try (ResultSet rs = stmt.executeQuery("SELECT COUNT(*) FROM real_estates WHERE name = 'Test Binasi' OR code LIKE 'TEST-%'")) {
                assertTrue(rs.next());
                assertEquals(0, rs.getInt(1), "Canlı FREEPDB1.real_estates tablosunda test kaydı olmamalıdır!");
            }

            try (ResultSet rs = stmt.executeQuery("SELECT COUNT(*) FROM webhook_delivery_logs WHERE idempotency_key LIKE 'IDEMP-TST%'")) {
                assertTrue(rs.next());
                assertEquals(0, rs.getInt(1), "Canlı FREEPDB1.webhook_delivery_logs tablosunda test kaydı olmamalıdır!");
            }

            // 2. Canlı geliştirme şemasının çekirdek varlık sayısı sabit kalmalıdır (16.459 kayıt)
            try (ResultSet rs = stmt.executeQuery("SELECT COUNT(*) FROM assets")) {
                assertTrue(rs.next());
                int count = rs.getInt(1);
                assertEquals(16459, count, "Geliştirme şeması (FREEPDB1) varlık sayısı (16.459) değişmeden korunmalıdır!");
            }
        }
    }

    @Test
    @DisplayName("A1.3: TESTPDB üzerinde yapılan veri yazma işlemlerinin FREEPDB1'e yansımadığının (çift yönlü izolasyon) kanıtı")
    void testCrossPdbDataIsolationProof() throws Exception {
        String testCode = "ISOLATION-PDB-" + System.currentTimeMillis();
        String leafTif = jdbcClient.sql("SELECT full_code FROM tasinir_codes WHERE is_leaf = 1 FETCH FIRST 1 ROWS ONLY")
                .query(String.class)
                .single();

        // 1. TESTPDB'ye yaz
        jdbcClient.sql("""
            INSERT INTO assets (code, name, category, tif_code, unit_name, location_info, status, is_deleted)
            VALUES (:code, 'İzolasyon Test Varlığı', 'DEMIRBAS', :tif, 'Test Birimi', 'Test Odası', 'Kullanımda (Ortak)', 0)
        """).param("code", testCode).param("tif", leafTif).update();

        // TESTPDB'de var olduğunu doğrula
        Integer inTest = jdbcClient.sql("SELECT COUNT(*) FROM assets WHERE code = :code")
                .param("code", testCode)
                .query(Integer.class)
                .single();
        assertEquals(1, inTest, "Kayıt TESTPDB veritabanında mevcut olmalıdır.");

        // 2. FREEPDB1'e bağlan ve bu kaydın orada OLMADIĞINI doğrula
        String devUrl = "jdbc:oracle:thin:@//localhost:1521/FREEPDB1";
        try (Connection conn = DriverManager.getConnection(devUrl, "varlik_app", "GebzeVarlik2026");
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT COUNT(*) FROM assets WHERE code = '" + testCode + "'")) {
            assertTrue(rs.next());
            assertEquals(0, rs.getInt(1), "TESTPDB'ye eklenen varlık kesinlikle canlı FREEPDB1'e sızmamalıdır!");
        }
    }
}
