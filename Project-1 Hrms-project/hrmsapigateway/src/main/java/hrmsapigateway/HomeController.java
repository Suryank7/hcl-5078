package hrmsapigateway;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HomeController {

    @GetMapping("/")
    public Map<String, String> home() {
        return Map.of(
            "service", "hrmsapigateway",
            "status", "UP",
            "routes", "/v1/user/api/** (attendance-service), /api/payroll/** (payroll-service)"
        );
    }
}
