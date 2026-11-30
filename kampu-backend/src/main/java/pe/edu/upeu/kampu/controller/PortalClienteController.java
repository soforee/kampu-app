package pe.edu.upeu.kampu.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import pe.edu.upeu.kampu.dto.*;
import pe.edu.upeu.kampu.services.PortalClienteService;
import pe.edu.upeu.kampu.services.ResenaService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/portal")
public class PortalClienteController {
    private final PortalClienteService portalService;
    private final ResenaService resenaService;

    public PortalClienteController(PortalClienteService portalService, ResenaService resenaService) {
        this.portalService = portalService;
        this.resenaService = resenaService;
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @GetMapping("/paquetes")
    public ResponseEntity<List<PortalPaqueteDTO>> misPaquetes() {
        return ResponseEntity.ok(portalService.misPaquetes());
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @GetMapping("/paquetes/{reservaId}")
    public ResponseEntity<PortalDetalleDTO> detalle(@PathVariable Long reservaId) {
        return ResponseEntity.ok(portalService.detalle(reservaId));
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @PostMapping("/reservas")
    public ResponseEntity<PortalPaqueteDTO> reservar(@Valid @RequestBody PortalReservaRequestDTO dto) {
        return new ResponseEntity<>(portalService.reservar(dto), HttpStatus.CREATED);
    }

    @PreAuthorize("hasAuthority('INFORMAR_PAGO')")
    @PostMapping("/paquetes/{reservaId}/pagos")
    public ResponseEntity<PagoDTO> informarPago(@PathVariable Long reservaId, @Valid @RequestBody InformarPagoRequestDTO dto) {
        return new ResponseEntity<>(portalService.informarPago(reservaId, dto), HttpStatus.CREATED);
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @PostMapping("/paquetes/{reservaId}/pasajeros")
    public ResponseEntity<PortalDetalleDTO.PortalPasajeroDTO> registrarPasajero(@PathVariable Long reservaId,
                                                                               @Valid @RequestBody PasajeroRequestDTO dto) {
        return new ResponseEntity<>(portalService.registrarPasajero(reservaId, dto), HttpStatus.CREATED);
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @PutMapping("/pasajeros/{pasajeroId}/datos-viaje")
    public ResponseEntity<Void> datosViaje(@PathVariable Long pasajeroId, @Valid @RequestBody DatosViajeDTO dto) {
        portalService.datosViaje(pasajeroId, dto);
        return ResponseEntity.noContent().build();
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @PutMapping("/paquetes/{reservaId}/vuelo")
    public ResponseEntity<Void> vuelo(@PathVariable Long reservaId, @Valid @RequestBody VueloRequestDTO dto) {
        portalService.vuelo(reservaId, dto);
        return ResponseEntity.noContent().build();
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @DeleteMapping("/pasajeros/{pasajeroId}")
    public ResponseEntity<Void> eliminarPasajero(@PathVariable Long pasajeroId) {
        portalService.eliminarPasajero(pasajeroId);
        return ResponseEntity.noContent().build();
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @GetMapping("/paquetes/{reservaId}/resena")
    public ResponseEntity<ResenaDTOs.Propia> miResena(@PathVariable Long reservaId) {
        return ResponseEntity.ok(resenaService.propia(reservaId));
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @PostMapping("/paquetes/{reservaId}/resena")
    public ResponseEntity<ResenaDTOs.Propia> opinar(@PathVariable Long reservaId, @Valid @RequestBody ResenaDTOs.NuevaResena dto) {
        return new ResponseEntity<>(resenaService.registrar(reservaId, dto), HttpStatus.CREATED);
    }

    @PreAuthorize("hasAuthority('VER_PAQUETES_PROPIOS')")
    @PostMapping("/paquetes/{reservaId}/anulacion")
    public ResponseEntity<Map<String, String>> solicitarAnulacion(@PathVariable Long reservaId, @Valid @RequestBody MotivoRequestDTO dto) {
        return ResponseEntity.ok(Map.of("resultado", portalService.solicitarAnulacion(reservaId, dto.motivo())));
    }
}
