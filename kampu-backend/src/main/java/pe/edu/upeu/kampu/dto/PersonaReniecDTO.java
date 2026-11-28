package pe.edu.upeu.kampu.dto;

public record PersonaReniecDTO(
        String dni,
        String nombres,
        String apellidoPaterno,
        String apellidoMaterno,
        String nombreCompleto
) {
}
