package pe.edu.upeu.kampu.dto;

import jakarta.validation.constraints.*;

public record TramoRequestDTO(
        Long tramoId,
        @NotNull(message = "Indica el día del tramo.")
        @Min(value = 1, message = "El día debe estar entre 1 y 99.")
        @Max(value = 99, message = "El día debe estar entre 1 y 99.")
        Integer diaNumero,
        @NotNull(message = "Indica la hora de salida del tramo.")
        @Pattern(regexp = "^([01][0-9]|2[0-3]):[0-5][0-9]$", message = "La hora tiene el formato HH:MM.")
        String horaSalida,
        @NotNull(message = "Elige el origen del tramo.")
        Long origenId,
        @NotNull(message = "Elige el destino del tramo.")
        Long destinoId,
        @NotNull(message = "Indica la duración del tramo.")
        @Min(value = 1, message = "La duración debe estar entre 1 y 1440 minutos.")
        @Max(value = 1440, message = "La duración debe estar entre 1 y 1440 minutos.")
        Integer duracionMin,
        @Size(max = 150, message = "La descripción admite máximo 150 caracteres.")
        String descripcion
) {
}
