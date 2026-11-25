package tr.gov.gebze.varlik.tasinir;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tr.gov.gebze.varlik.common.ApiException;
import tr.gov.gebze.varlik.common.PageResponse;

@RestController
@RequestMapping("/api/tasinir-codes")
public class TasinirCodeController {

    private final TasinirCodeRepository repository;

    public TasinirCodeController(TasinirCodeRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public PageResponse<TasinirCode> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String accountCode,
            @RequestParam(required = false) String parentCode,
            @RequestParam(required = false) Integer level,
            @RequestParam(required = false) Boolean leafOnly,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size
    ) {
        return repository.search(q, accountCode, parentCode, level, leafOnly, page, size);
    }

    @GetMapping("/summary")
    public TasinirCodeSummary getSummary() {
        return repository.getSummary();
    }

    @GetMapping("/children")
    public List<TasinirCode> getChildren(@RequestParam(required = false) String parentCode) {
        return repository.findChildren(parentCode);
    }

    @GetMapping("/{code}")
    public TasinirCode getByCode(@PathVariable String code) {
        return repository.findByFullCode(code)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Taşınır kodu bulunamadı: " + code));
    }
}
