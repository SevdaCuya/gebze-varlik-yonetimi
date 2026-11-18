package tr.gov.gebze.varlik.storage;

import java.io.IOException;
import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

public interface StorageService {

    StoredFile store(MultipartFile file, String subDirectory) throws IOException;

    Resource loadAsResource(String storedFileName);

    void delete(String storedFileName);
}
