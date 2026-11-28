package pe.edu.upeu.kampu.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.edu.upeu.kampu.dto.PersonaReniecDTO;
import pe.edu.upeu.kampu.exception.BusinessException;
import pe.edu.upeu.kampu.exception.ResourceNotFoundException;
import pe.edu.upeu.kampu.seguridad.LimiteSolicitudes;
import pe.edu.upeu.kampu.seguridad.SesionActual;
import pe.edu.upeu.kampu.services.ReniecService;

import java.time.Duration;

@RestController
@RequestMapping("/api/v1/documentos")
public class DocumentoController {
    private final ReniecService reniec;
    private final LimiteSolicitudes limite;

    public DocumentoController(ReniecService reniec, LimiteSolicitudes limite) {
        this.reniec = reniec;
        this.limite = limite;
    }

    @GetMapping("/dni/{numero}")
    @PreAuthorize("hasAuthority('GESTIONAR_CLIENTES')")
    public PersonaReniecDTO consultarDni(@PathVariable String numero) {
        if (numero == null || !numero.trim().matches("\\d{8}")) {
            throw new BusinessException("El DNI tiene 8 dígitos.");
        }
        limite.verificar("reniec", SesionActual.usuario(), 60, Duration.ofHours(1));
        ReniecService.Consulta c = reniec.consultar(numero);
        return switch (c.estado()) {
            case ENCONTRADO -> c.persona();
            case NO_ENCONTRADO -> throw new ResourceNotFoundException("No encontramos ese DNI en RENIEC. Revisa el número.");
            case NO_DISPONIBLE -> throw new BusinessException("La consulta a RENIEC no está disponible ahora. Completa el nombre a mano.");
        };
    }
}
