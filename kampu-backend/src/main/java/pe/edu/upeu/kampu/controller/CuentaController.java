package pe.edu.upeu.kampu.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.edu.upeu.kampu.dto.CambioClavePropiaRequestDTO;
import pe.edu.upeu.kampu.dto.UsuarioDTO;
import pe.edu.upeu.kampu.seguridad.LimiteSolicitudes;
import pe.edu.upeu.kampu.seguridad.SesionActual;
import pe.edu.upeu.kampu.services.IUsuarioService;

import java.time.Duration;

@RestController
@PreAuthorize("isAuthenticated()")
@RequestMapping("/api/v1/cuenta")
public class CuentaController {
    private final IUsuarioService usuarioService;
    private final LimiteSolicitudes limite;

    public CuentaController(IUsuarioService usuarioService, LimiteSolicitudes limite) {
        this.usuarioService = usuarioService;
        this.limite = limite;
    }

    @GetMapping
    public ResponseEntity<UsuarioDTO> miPerfil() {
        return ResponseEntity.ok(usuarioService.miPerfil());
    }

    @PatchMapping("/clave")
    public ResponseEntity<Void> cambiarMiClave(@Valid @RequestBody CambioClavePropiaRequestDTO dto) {
        limite.verificar("cambio-clave", SesionActual.usuario(), 5, Duration.ofMinutes(15));
        usuarioService.cambiarMiClave(dto);
        return ResponseEntity.noContent().build();
    }
}
