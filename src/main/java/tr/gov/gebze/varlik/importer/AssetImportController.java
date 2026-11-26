package tr.gov.gebze.varlik.importer;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import tr.gov.gebze.varlik.common.AuthService;
import tr.gov.gebze.varlik.common.UserSession;

@RestController
@RequestMapping("/api/import")
public class AssetImportController {

    private final AssetImportService importService;
    private final DataReadinessService readinessService;
    private final AuthService authService;

    public AssetImportController(
            AssetImportService importService,
            DataReadinessService readinessService,
            AuthService authService
    ) {
        this.importService = importService;
        this.readinessService = readinessService;
        this.authService = authService;
    }

    @PostMapping(value = "/preview", consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    public AssetImportService.ImportPreviewResult previewFile(
            @RequestParam("file") MultipartFile file
    ) throws Exception {
        return importService.previewAndValidate(file.getInputStream());
    }

    @PostMapping(value = "/preview", consumes = {MediaType.TEXT_PLAIN_VALUE, "text/csv", MediaType.APPLICATION_JSON_VALUE})
    public AssetImportService.ImportPreviewResult previewRaw(
            @RequestBody String rawCsv
    ) {
        InputStream is = new ByteArrayInputStream(rawCsv.getBytes(StandardCharsets.UTF_8));
        return importService.previewAndValidate(is);
    }

    @PostMapping(value = "/execute", consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    public AssetImportService.ImportExecutionResult executeFile(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "rollbackOnError", defaultValue = "true") boolean rollbackOnError
    ) throws Exception {
        UserSession session = authService.requireWriteAccess(token);
        return importService.executeImport(file.getInputStream(), rollbackOnError, session.fullName());
    }

    @PostMapping(value = "/execute", consumes = {MediaType.TEXT_PLAIN_VALUE, "text/csv", MediaType.APPLICATION_JSON_VALUE})
    public AssetImportService.ImportExecutionResult executeRaw(
            @RequestHeader(value = "X-Auth-Token", required = false) String token,
            @RequestBody String rawCsv,
            @RequestParam(value = "rollbackOnError", defaultValue = "true") boolean rollbackOnError
    ) {
        UserSession session = authService.requireWriteAccess(token);
        InputStream is = new ByteArrayInputStream(rawCsv.getBytes(StandardCharsets.UTF_8));
        return importService.executeImport(is, rollbackOnError, session.fullName());
    }

    @GetMapping("/readiness-scorecard")
    public DataReadinessService.ReadinessScorecard getReadinessScorecard() {
        return readinessService.calculateScorecard();
    }
}
