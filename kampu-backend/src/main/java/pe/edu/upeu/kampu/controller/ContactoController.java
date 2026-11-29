package pe.edu.upeu.kampu.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/contacto")
public class ContactoController {
    public record ContactoDTO(String email, String telefono, String ciudad, String instagram, String facebook,
                              String tiktok, String horario, String horarioEn, String direccion, BigDecimal latitud, BigDecimal longitud,
                              String razonSocial, String ruc, String registroTurismo, List<String> mediosPago) {}

    private final JdbcTemplate jdbc;
    private final Map<String, String> datos;

    public ContactoController(JdbcTemplate jdbc,
                              @Value("${KAMPU_CONTACTO_EMAIL:reservas@kampu.pe}") String email,
                              @Value("${KAMPU_CONTACTO_TELEFONO:+51 984 000 000}") String telefono,
                              @Value("${KAMPU_CONTACTO_CIUDAD:Tarapoto, San Martín}") String ciudad,
                              @Value("${KAMPU_CONTACTO_INSTAGRAM:}") String instagram,
                              @Value("${KAMPU_CONTACTO_FACEBOOK:}") String facebook,
                              @Value("${KAMPU_CONTACTO_TIKTOK:}") String tiktok,
                              @Value("${KAMPU_CONTACTO_HORARIO:Lunes a sábado de 9:00 a. m. a 6:00 p. m.}") String horario,
                              @Value("${KAMPU_CONTACTO_HORARIO_EN:Monday to Saturday, 9:00 a.m. to 6:00 p.m.}") String horarioEn,
                              @Value("${KAMPU_RAZON_SOCIAL:Kampu Tours}") String razonSocial,
                              @Value("${KAMPU_RUC:}") String ruc,
                              @Value("${KAMPU_REGISTRO_TURISMO:}") String registroTurismo,
                              @Value("${KAMPU_MEDIOS_PAGO:YAPE,PLIN,TRANSFERENCIA,DEPOSITO,EFECTIVO}") String mediosPago) {
        this.jdbc = jdbc;
        this.datos = Map.ofEntries(Map.entry("email", email), Map.entry("telefono", telefono), Map.entry("ciudad", ciudad),
                Map.entry("instagram", instagram), Map.entry("facebook", facebook), Map.entry("tiktok", tiktok),
                Map.entry("horario", horario), Map.entry("horarioEn", horarioEn), Map.entry("razonSocial", razonSocial), Map.entry("ruc", ruc),
                Map.entry("registroTurismo", registroTurismo), Map.entry("mediosPago", mediosPago));
    }

    @GetMapping
    public ContactoDTO obtener() {
        String direccion = null;
        BigDecimal latitud = null;
        BigDecimal longitud = null;
        try {
            List<Map<String, Object>> oficina = jdbc.queryForList(
                    "SELECT direccion, latitud, longitud FROM LUGARES WHERE tipo_lugar = 'OFICINA' FETCH FIRST 1 ROWS ONLY");
            if (!oficina.isEmpty()) {
                direccion = (String) oficina.get(0).get("DIRECCION");
                latitud = (BigDecimal) oficina.get(0).get("LATITUD");
                longitud = (BigDecimal) oficina.get(0).get("LONGITUD");
            }
        } catch (RuntimeException ignorada) {
        }
        List<String> medios = Arrays.stream(datos.get("mediosPago").split(","))
                .map(String::trim).filter(s -> !s.isEmpty()).map(String::toUpperCase).toList();
        return new ContactoDTO(datos.get("email"), datos.get("telefono"), datos.get("ciudad"), datos.get("instagram"),
                datos.get("facebook"), datos.get("tiktok"), datos.get("horario"), datos.get("horarioEn"), direccion, latitud, longitud,
                datos.get("razonSocial"), datos.get("ruc"), datos.get("registroTurismo"), medios);
    }
}
