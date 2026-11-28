package pe.edu.upeu.kampu.services;

import com.fasterxml.jackson.databind.JsonNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import pe.edu.upeu.kampu.dto.PersonaReniecDTO;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
public class ReniecService {
    private static final Logger log = LoggerFactory.getLogger(ReniecService.class);
    private static final int MAX_CACHE = 2000;

    public enum Estado { ENCONTRADO, NO_ENCONTRADO, NO_DISPONIBLE }

    public record Consulta(Estado estado, PersonaReniecDTO persona) {
    }

    private final RestClient cliente;
    private final String token;
    private final Map<String, Optional<PersonaReniecDTO>> cache = new ConcurrentHashMap<>();

    public ReniecService(@Value("${kampu.reniec.url:https://api.decolecta.com}") String url,
                         @Value("${kampu.reniec.token:}") String token) {
        SimpleClientHttpRequestFactory tiempos = new SimpleClientHttpRequestFactory();
        tiempos.setConnectTimeout(4000);
        tiempos.setReadTimeout(6000);
        this.token = token == null ? "" : token.trim();
        this.cliente = RestClient.builder().baseUrl(url).requestFactory(tiempos)
                .defaultHeader("Authorization", "Bearer " + this.token)
                .defaultHeader("Content-Type", "application/json").build();
    }

    public boolean habilitado() {
        return !token.isEmpty();
    }

    public Consulta consultar(String dni) {
        String numero = dni == null ? "" : dni.trim();
        if (!numero.matches("\\d{8}")) return new Consulta(Estado.NO_ENCONTRADO, null);
        if (!habilitado()) return new Consulta(Estado.NO_DISPONIBLE, null);
        Optional<PersonaReniecDTO> guardado = cache.get(numero);
        if (guardado != null) {
            return guardado.map(p -> new Consulta(Estado.ENCONTRADO, p)).orElse(new Consulta(Estado.NO_ENCONTRADO, null));
        }
        try {
            JsonNode r = cliente.get().uri(u -> u.path("/v1/reniec/dni").queryParam("numero", numero).build())
                    .retrieve().body(JsonNode.class);
            if (r == null || r.path("document_number").asText("").isBlank()) {
                return new Consulta(Estado.NO_DISPONIBLE, null);
            }
            PersonaReniecDTO p = persona(numero, r);
            guardar(numero, Optional.of(p));
            return new Consulta(Estado.ENCONTRADO, p);
        } catch (HttpClientErrorException e) {
            int codigo = e.getStatusCode().value();
            if (codigo == 404 || codigo == 422) {
                guardar(numero, Optional.empty());
                return new Consulta(Estado.NO_ENCONTRADO, null);
            }
            log.warn("Consulta RENIEC rechazada ({}): {}", codigo, e.getResponseBodyAsString());
            return new Consulta(Estado.NO_DISPONIBLE, null);
        } catch (RuntimeException e) {
            log.warn("Consulta RENIEC no disponible: {}", e.getMessage());
            return new Consulta(Estado.NO_DISPONIBLE, null);
        }
    }

    public static boolean nombreCoincide(String escrito, PersonaReniecDTO p) {
        Set<String> dado = palabras(escrito);
        Set<String> oficial = palabras(p.nombres() + " " + p.apellidoPaterno() + " " + p.apellidoMaterno());
        String primerNombre = normalizar(p.nombres()).split(" ")[0];
        if (dado.isEmpty() || primerNombre.isEmpty() || !oficial.containsAll(dado)) return false;
        return dado.contains(primerNombre) && dado.containsAll(palabras(p.apellidoPaterno()));
    }

    private void guardar(String numero, Optional<PersonaReniecDTO> valor) {
        if (cache.size() >= MAX_CACHE) cache.clear();
        cache.put(numero, valor);
    }

    private static PersonaReniecDTO persona(String numero, JsonNode r) {
        String nombres = titulo(r.path("first_name").asText(""));
        String paterno = titulo(r.path("first_last_name").asText(""));
        String materno = titulo(r.path("second_last_name").asText(""));
        String completo = (nombres + " " + paterno + " " + materno).trim().replaceAll("\\s+", " ");
        return new PersonaReniecDTO(numero, nombres, paterno, materno, completo);
    }

    private static Set<String> palabras(String texto) {
        String n = normalizar(texto);
        return n.isEmpty() ? Set.of() : Arrays.stream(n.split(" ")).collect(Collectors.toSet());
    }

    private static String normalizar(String texto) {
        if (texto == null) return "";
        String sinTildes = Normalizer.normalize(texto, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return sinTildes.toUpperCase(Locale.ROOT).replaceAll("[^A-Z]+", " ").trim();
    }

    private static String titulo(String texto) {
        return Arrays.stream(texto.trim().toLowerCase(new Locale("es", "PE")).split("\\s+"))
                .filter(s -> !s.isEmpty())
                .map(s -> Character.toUpperCase(s.charAt(0)) + s.substring(1))
                .collect(Collectors.joining(" "));
    }
}
