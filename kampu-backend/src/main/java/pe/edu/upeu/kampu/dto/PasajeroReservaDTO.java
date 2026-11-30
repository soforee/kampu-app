package pe.edu.upeu.kampu.dto;

import pe.edu.upeu.kampu.entity.PasajeroReserva;

import java.time.LocalDate;

public record PasajeroReservaDTO(
        Long pasajeroId,
        Long reservaId,
        String nombreCompleto,
        String tipoDocumento,
        String numeroDocumento,
        String nacionalidad,
        LocalDate fechaNacimiento,
        String telefono,
        String idioma,
        String restricciones,
        String contactoEmergencia,
        String telefonoEmergencia
) {
    public static PasajeroReservaDTO desde(PasajeroReserva p) {
        return new PasajeroReservaDTO(p.getPasajeroId(), p.getReservaId(), p.getNombreCompleto(), p.getTipoDocumento(),
                p.getNumeroDocumento(), p.getNacionalidad() == null ? "" : p.getNacionalidad(), p.getFechaNacimiento(),
                p.getTelefono(), p.getIdioma(), p.getRestricciones(), p.getContactoEmergencia(), p.getTelefonoEmergencia());
    }
}
