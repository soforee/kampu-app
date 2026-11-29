package pe.edu.upeu.kampu.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import pe.edu.upeu.kampu.dto.ResenaDTOs;
import pe.edu.upeu.kampu.services.ResenaService;

import java.util.List;

@RestController
@RequestMapping("/api/v1/resenas")
public class ResenaController {
    private final ResenaService servicio;

    public ResenaController(ResenaService servicio) {
        this.servicio = servicio;
    }

    @GetMapping
    public List<ResenaDTOs.Publica> publicas() {
        return servicio.publicas();
    }

    @GetMapping("/moderacion")
    @PreAuthorize("hasAuthority('MODERAR_RESENAS')")
    public List<ResenaDTOs.Moderacion> paraModerar(@RequestParam(required = false) String estado) {
        return servicio.paraModerar(estado);
    }

    @PutMapping("/{resenaId}/estado")
    @PreAuthorize("hasAuthority('MODERAR_RESENAS')")
    public ResponseEntity<Void> moderar(@PathVariable Long resenaId, @Valid @RequestBody ResenaDTOs.CambioEstado dto) {
        servicio.moderar(resenaId, dto.estado());
        return ResponseEntity.noContent().build();
    }
}
