package pe.edu.upeu.kampu.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record DatosViajeDTO(
        @Size(max = 20, message = "El teléfono admite máximo 20 caracteres.")
        @Pattern(regexp = Reglas.TELEFONO, message = Reglas.MSG_TELEFONO)
        String telefono,
        @Size(max = 30, message = "El idioma admite máximo 30 caracteres.")
        @Pattern(regexp = "^$|^[\\p{L} ,/-]+$", message = "El idioma solo admite letras.")
        String idioma,
        @Size(max = 300, message = "Las restricciones admiten máximo 300 caracteres.")
        String restricciones,
        @Size(max = 100, message = "El contacto de emergencia admite máximo 100 caracteres.")
        String contactoEmergencia,
        @Size(max = 20, message = "El teléfono de emergencia admite máximo 20 caracteres.")
        @Pattern(regexp = Reglas.TELEFONO, message = Reglas.MSG_TELEFONO)
        String telefonoEmergencia
) {
    public static String limpio(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    public void validar() {
        if (!Reglas.telefonoValido(telefono) || !Reglas.telefonoValido(telefonoEmergencia)) {
            throw new pe.edu.upeu.kampu.exception.BusinessException(Reglas.MSG_TELEFONO);
        }
        if ((limpio(contactoEmergencia) == null) != (limpio(telefonoEmergencia) == null)) {
            throw new pe.edu.upeu.kampu.exception.BusinessException("Indica el nombre y el teléfono del contacto de emergencia juntos.");
        }
    }
}
