package pe.edu.upeu.kampu.dto;

import jakarta.validation.constraints.Pattern;

import java.time.LocalDateTime;

public record VueloRequestDTO(
        @Pattern(regexp = "^$|^\\s*[A-Za-z0-9]{2}[A-Za-z]?[ -]?[0-9]{1,4}\\s*$", message = "El vuelo tiene el formato de la aerolínea y el número, ej. LA2040.")
        String vueloNumero,
        LocalDateTime vueloLlegada
) {
    public String numero() {
        return vueloNumero == null || vueloNumero.isBlank() ? null : vueloNumero.replaceAll("[\\s-]", "").toUpperCase();
    }

    public void validar() {
        if ((numero() == null) != (vueloLlegada == null)) {
            throw new pe.edu.upeu.kampu.exception.BusinessException("Indica el número de vuelo y su hora de llegada juntos.");
        }
    }
}
