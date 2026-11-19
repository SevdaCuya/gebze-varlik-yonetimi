package tr.gov.gebze.varlik.storage;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import tr.gov.gebze.varlik.common.ApiException;

@Service
public class LocalStorageService implements StorageService {

    private static final Logger logger = LoggerFactory.getLogger(LocalStorageService.class);
    private static final long MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "pdf", "png", "jpg", "jpeg", "webp", "doc", "docx"
    );

    private final Path rootLocation;

    public LocalStorageService(@Value("${app.storage.upload-dir:uploads/documents}") String uploadDir) {
        this.rootLocation = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.rootLocation);
            logger.info("LocalStorageService başlatıldı. Depolama dizini: {}", this.rootLocation);
        } catch (IOException e) {
            throw new IllegalStateException("Depolama dizini oluşturulamadı: " + this.rootLocation, e);
        }
    }

    @Override
    public StoredFile store(MultipartFile file, String subDirectory) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Yüklenecek dosya boş olamaz.");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Dosya boyutu 15 MB sınırını aşamaz.");
        }

        String rawOriginalName = file.getOriginalFilename();
        if (rawOriginalName == null || rawOriginalName.isBlank()) {
            rawOriginalName = "belge.pdf";
        }

        // 1. Path traversal ve özel karakter temizliği
        String cleanBaseName = Paths.get(rawOriginalName).getFileName().toString();
        cleanBaseName = cleanBaseName.replaceAll("[^a-zA-Z0-9._-]", "_");

        // 2. Uzantı kontrolü
        String ext = "";
        int dotIdx = cleanBaseName.lastIndexOf('.');
        if (dotIdx > 0 && dotIdx < cleanBaseName.length() - 1) {
            ext = cleanBaseName.substring(dotIdx + 1).toLowerCase(Locale.ROOT);
        }
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Desteklenmeyen dosya türü: ." + ext + ". İzin verilenler: PDF, PNG, JPG, JPEG, WEBP, DOC, DOCX.");
        }

        // 3. Magic Bytes (İçerik Başlığı) Doğrulaması
        validateMagicBytes(file, ext);

        // 4. Benzersiz dosya adı üretimi
        String storedFileName = "doc_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 8) + "." + ext;

        Path targetDir = this.rootLocation;
        if (subDirectory != null && !subDirectory.isBlank()) {
            String cleanSub = subDirectory.replaceAll("[^a-zA-Z0-9_-]", "");
            targetDir = this.rootLocation.resolve(cleanSub).normalize();
            if (!targetDir.startsWith(this.rootLocation)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Geçersiz alt dizin yolu.");
            }
            Files.createDirectories(targetDir);
        }

        Path destinationFile = targetDir.resolve(storedFileName).normalize();
        if (!destinationFile.startsWith(this.rootLocation)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Güvenlik ihlali: Dosya hedef dizin dışına yazılamaz.");
        }

        try (InputStream inputStream = file.getInputStream()) {
            Files.copy(inputStream, destinationFile, StandardCopyOption.REPLACE_EXISTING);
        }

        String relativePath = this.rootLocation.relativize(destinationFile).toString().replace('\\', '/');
        logger.info("Dosya başarıyla depolandı: {} (Boyut: {} bayt)", relativePath, file.getSize());

        return new StoredFile(cleanBaseName, storedFileName, file.getContentType(), file.getSize(), relativePath);
    }

    @Override
    public Resource loadAsResource(String storedFileName) {
        try {
            if (storedFileName == null || storedFileName.contains("..") || storedFileName.contains("/") || storedFileName.contains("\\")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Geçersiz dosya adı.");
            }

            Path file = resolveFile(storedFileName);
            if (!file.startsWith(this.rootLocation)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Dizin dışı dosya erişimi engellendi.");
            }

            Resource resource = new UrlResource(file.toUri());
            if (resource.exists() && resource.isReadable()) {
                return resource;
            } else {
                throw new ApiException(HttpStatus.NOT_FOUND, "İstenen fiziksel dosya bulunamadı: " + storedFileName);
            }
        } catch (MalformedURLException e) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Dosya yolu çözümlenemedi: " + e.getMessage());
        }
    }

    @Override
    public void delete(String storedFileName) {
        if (storedFileName == null || storedFileName.isBlank()) return;
        try {
            Path file = resolveFile(storedFileName);
            if (file.startsWith(this.rootLocation) && Files.exists(file)) {
                Files.delete(file);
                logger.info("Depolanan dosya silindi: {}", storedFileName);
            }
        } catch (Exception e) {
            logger.warn("Dosya silinirken hata: {} ({})", storedFileName, e.getMessage());
        }
    }

    private Path resolveFile(String storedFileName) {
        Path direct = this.rootLocation.resolve(storedFileName).normalize();
        if (Files.exists(direct)) {
            return direct;
        }
        Path inSub = this.rootLocation.resolve("documents").resolve(storedFileName).normalize();
        if (Files.exists(inSub)) {
            return inSub;
        }
        try (var stream = Files.walk(this.rootLocation, 2)) {
            var found = stream.filter(p -> p.getFileName() != null && p.getFileName().toString().equals(storedFileName)).findFirst();
            if (found.isPresent()) {
                return found.get().normalize();
            }
        } catch (IOException ignored) {}
        return direct;
    }

    private void validateMagicBytes(MultipartFile file, String ext) throws IOException {
        byte[] header = new byte[8];
        try (InputStream is = file.getInputStream()) {
            int read = is.read(header);
            if (read < 4) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Bozuk veya geçersiz dosya içeriği.");
            }
        }

        // PDF: %PDF (0x25, 0x50, 0x44, 0x46)
        if ("pdf".equals(ext)) {
            if (header[0] != 0x25 || header[1] != 0x50 || header[2] != 0x44 || header[3] != 0x46) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dosya içeriği geçerli bir PDF formatında değil.");
            }
        }
        // PNG: 89 50 4E 47
        else if ("png".equals(ext)) {
            if ((header[0] & 0xFF) != 0x89 || header[1] != 0x50 || header[2] != 0x4E || header[3] != 0x47) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dosya içeriği geçerli bir PNG görseli değil.");
            }
        }
        // JPEG: FF D8 FF
        else if ("jpg".equals(ext) || "jpeg".equals(ext)) {
            if ((header[0] & 0xFF) != 0xFF || (header[1] & 0xFF) != 0xD8 || (header[2] & 0xFF) != 0xFF) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dosya içeriği geçerli bir JPEG görseli değil.");
            }
        }
        // DOCX / ZIP: PK.. (0x50, 0x4B)
        else if ("docx".equals(ext)) {
            if (header[0] != 0x50 || header[1] != 0x4B) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dosya içeriği geçerli bir DOCX belgesi değil.");
            }
        }
    }
}
