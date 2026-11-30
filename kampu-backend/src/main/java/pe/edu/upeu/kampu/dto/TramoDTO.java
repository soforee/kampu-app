package pe.edu.upeu.kampu.dto;

public record TramoDTO(
        Long tramoId,
        Integer diaNumero,
        Integer orden,
        String horaSalida,
        Long origenId,
        String origen,
        Long destinoId,
        String destino,
        Integer duracionMin,
        String descripcion
) {
}
