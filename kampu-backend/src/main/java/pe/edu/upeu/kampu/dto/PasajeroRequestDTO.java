package pe.edu.upeu.kampu.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record PasajeroRequestDTO(
        @NotBlank(message = "Completa nombre y documento de todos los pasajeros.")
        @Size(max = 150, message = "El nombre del pasajero admite máximo 150 caracteres.")
        @Pattern(regexp = Reglas.NOMBRE_PERSONA, message = "El nombre del pasajero " + Reglas.MSG_NOMBRE_PERSONA)
        String nombreCompleto,
        @NotNull(message = "El tipo de documento del pasajero es obligatorio.")
        @Pattern(regexp = "DNI|CE|PASAPORTE", message = "El tipo de documento debe ser DNI, CE o PASAPORTE.")
        String tipoDocumento,
        @NotBlank(message = "Completa nombre y documento de todos los pasajeros.")
        @Size(max = 20, message = "El documento del pasajero admite máximo 20 caracteres.")
        String numeroDocumento,
        @Size(max = 50, message = "La nacionalidad admite máximo 50 caracteres.")
        @Pattern(regexp = Reglas.NACIONALIDAD, message = "La nacionalidad solo admite letras y espacios.")
        String nacionalidad,
        @Past(message = "La fecha de nacimiento debe ser anterior a hoy.")
        LocalDate fechaNacimiento,
        @Size(max = 20, message = "El teléfono admite máximo 20 caracteres.")
        @Pattern(regexp = Reglas.TELEFONO, message = Reglas.MSG_TELEFONO)
        String telefono,
        @Size(max = 30, message = "El idioma admite máximo 30 caracteres.")
        String idioma,
        @Size(max = 300, message = "Las restricciones admiten máximo 300 caracteres.")
        String restricciones,
        @Size(max = 100, message = "El contacto de emergencia admite máximo 100 caracteres.")
        String contactoEmergencia,
        @Size(max = 20, message = "El teléfono de emergencia admite máximo 20 caracteres.")
        @Pattern(regexp = Reglas.TELEFONO, message = Reglas.MSG_TELEFONO)
        String telefonoEmergencia
) {
    public DatosViajeDTO viaje() {
        return new DatosViajeDTO(telefono, idioma, restricciones, contactoEmergencia, telefonoEmergencia);
    }
}
