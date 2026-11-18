package tr.gov.gebze.varlik.storage;

public record StoredFile(
        String originalFileName,
        String storedFileName,
        String contentType,
        long sizeBytes,
        String relativePath
) {
}
