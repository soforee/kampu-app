package pe.edu.upeu.kampu.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

public final class ResenaDTOs {
    private ResenaDTOs() {
    }

    public record NuevaResena(
            @NotNull(message = "Elige de 1 a 5 estrellas.")
            @Min(value = 1, message = "Elige de 1 a 5 estrellas.")
            @Max(value = 5, message = "Elige de 1 a 5 estrellas.")
            Integer calificacion,
            @NotBlank(message = "Escribe un comentario.")
            @Size(min = 10, max = 600, message = "El comentario debe tener entre 10 y 600 caracteres.")
            String comentario
    ) {
    }

    public record CambioEstado(
            @NotBlank(message = "Indica el estado.")
            @Pattern(regexp = "APROBADA|RECHAZADA|PENDIENTE", message = "Estado de reseña no válido.")
            String estado
    ) {
    }

    public record Publica(
            Long resenaId,
            String nombre,
            String paquete,
            Integer calificacion,
            String comentario,
            LocalDate fechaViaje
    ) {
    }

    public record Propia(
            boolean puedeOpinar,
            Integer calificacion,
            String comentario,
            String estado
    ) {
    }

    public record Moderacion(
            Long resenaId,
            Long reservaId,
            String cliente,
            String email,
            String paquete,
            Integer calificacion,
            String comentario,
            String estado,
            LocalDateTime fechaCreacion,
            LocalDateTime fechaModeracion,
            String moderadoPor
    ) {
    }
}
