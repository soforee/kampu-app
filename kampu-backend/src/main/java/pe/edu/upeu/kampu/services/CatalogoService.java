package pe.edu.upeu.kampu.services;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.edu.upeu.kampu.dto.*;
import pe.edu.upeu.kampu.entity.Lugar;
import pe.edu.upeu.kampu.entity.PaqueteItinerario;
import pe.edu.upeu.kampu.exception.BusinessException;
import pe.edu.upeu.kampu.exception.ResourceNotFoundException;
import pe.edu.upeu.kampu.repository.LugarRepository;
import pe.edu.upeu.kampu.repository.PaqueteItinerarioRepository;
import pe.edu.upeu.kampu.repository.PaqueteTourRepository;

import java.sql.CallableStatement;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.Types;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class CatalogoService {
    private final JdbcTemplate jdbc;
    private final PaqueteTourRepository paqueteRepository;
    private final PaqueteItinerarioRepository itinerarioRepository;
    private final LugarRepository lugarRepository;

    public CatalogoService(JdbcTemplate jdbc, PaqueteTourRepository paqueteRepository,
                           PaqueteItinerarioRepository itinerarioRepository, LugarRepository lugarRepository) {
        this.jdbc = jdbc;
        this.paqueteRepository = paqueteRepository;
        this.itinerarioRepository = itinerarioRepository;
        this.lugarRepository = lugarRepository;
    }

    @Transactional(readOnly = true)
    public List<CalendarioDiaDTO> calendario(Long paqueteId, LocalDate desde, Integer dias) {
        existe(paqueteId);
        return jdbc.execute((java.sql.Connection con) -> {
            try (CallableStatement cs = con.prepareCall("{call PKG_RESERVAS.calendario(?, ?, ?, ?)}")) {
                cs.setLong(1, paqueteId);
                cs.setDate(2, Date.valueOf(desde == null ? LocalDate.now() : desde));
                cs.setInt(3, dias == null ? 30 : dias);
                cs.registerOutParameter(4, Types.REF_CURSOR);
                cs.execute();
                List<CalendarioDiaDTO> lista = new ArrayList<>();
                try (ResultSet rs = cs.getObject(4, ResultSet.class)) {
                    while (rs.next()) {
                        long salida = rs.getLong("salida_id");
                        Long salidaId = rs.wasNull() ? null : salida;
                        lista.add(new CalendarioDiaDTO(rs.getDate("fecha").toLocalDate(), "SI".equals(rs.getString("opera")),
                                salidaId, rs.getString("estado_salida"), rs.getInt("cupos_disponibles"),
                                rs.getInt("faltan_para_garantizar"), "SI".equals(rs.getString("reservable_web"))));
                    }
                }
                return lista;
            }
        });
    }

    @Transactional(readOnly = true)
    public List<PuntoRecojoDTO> puntosRecojo(Long paqueteId) {
        existe(paqueteId);
        return jdbc.execute((java.sql.Connection con) -> {
            try (CallableStatement cs = con.prepareCall("{call PKG_GESTION_PAQUETES_CLIENTE.puntos_recojo(?, ?)}")) {
                cs.setLong(1, paqueteId);
                cs.registerOutParameter(2, Types.REF_CURSOR);
                cs.execute();
                List<PuntoRecojoDTO> lista = new ArrayList<>();
                try (ResultSet rs = cs.getObject(2, ResultSet.class)) {
                    while (rs.next()) {
                        lista.add(new PuntoRecojoDTO(rs.getLong("lugar_id"), rs.getString("nombre"), rs.getString("tipo_lugar"),
                                rs.getString("ciudad"), rs.getString("direccion") == null ? "" : rs.getString("direccion"),
                                rs.getInt("minutos_antes_recojo"), rs.getString("hora_recojo"), "SI".equals(rs.getString("por_defecto"))));
                    }
                }
                return lista;
            }
        });
    }

    @Transactional(readOnly = true)
    public List<ItinerarioDTO> itinerario(Long paqueteId) {
        existe(paqueteId);
        Map<Long, Lugar> lugares = lugarRepository.findAll().stream().collect(Collectors.toMap(Lugar::getLugarId, Function.identity()));
        return itinerarioRepository.findByPaqueteIdOrderByDiaNumeroAscOrdenAsc(paqueteId).stream()
                .map(i -> ItinerarioDTO.desde(i, i.getLugarId() == null || !lugares.containsKey(i.getLugarId()) ? null
                        : lugares.get(i.getLugarId()).getNombre())).toList();
    }

    @Transactional
    public ItinerarioDTO guardarActividad(Long paqueteId, Long itinerarioId, ItinerarioRequestDTO dto) {
        existe(paqueteId);
        PaqueteItinerario i = itinerarioId == null ? new PaqueteItinerario()
                : itinerarioRepository.findById(itinerarioId).filter(x -> x.getPaqueteId().equals(paqueteId))
                .orElseThrow(() -> new ResourceNotFoundException("Actividad no encontrada con Id: " + itinerarioId));
        if (dto.lugarId() != null && !lugarRepository.existsById(dto.lugarId())) throw new BusinessException("El lugar seleccionado no existe.");
        i.setPaqueteId(paqueteId);
        i.setDiaNumero(dto.diaNumero());
        i.setOrden(dto.orden() == null ? 1 : dto.orden());
        i.setLugarId(dto.lugarId());
        i.setTitulo(dto.titulo().trim());
        i.setDescripcion(dto.descripcion() == null || dto.descripcion().isBlank() ? null : dto.descripcion().trim());
        i.setHoraInicio(dto.horaInicio() == null || dto.horaInicio().isBlank() ? null : dto.horaInicio());
        PaqueteItinerario guardado = itinerarioRepository.saveAndFlush(i);
        String lugar = guardado.getLugarId() == null ? null : lugarRepository.findById(guardado.getLugarId()).map(Lugar::getNombre).orElse(null);
        return ItinerarioDTO.desde(guardado, lugar);
    }

    @Transactional
    public void eliminarActividad(Long paqueteId, Long itinerarioId) {
        PaqueteItinerario i = itinerarioRepository.findById(itinerarioId).filter(x -> x.getPaqueteId().equals(paqueteId))
                .orElseThrow(() -> new ResourceNotFoundException("Actividad no encontrada con Id: " + itinerarioId));
        itinerarioRepository.delete(i);
    }

    @Transactional(readOnly = true)
    public List<TramoDTO> tramos(Long paqueteId) {
        existe(paqueteId);
        return jdbc.query("""

                SELECT t.tramo_id, t.dia_numero, t.orden, t.hora_salida, t.origen_id, lo.nombre AS origen,
                       t.destino_id, ld.nombre AS destino, t.duracion_min, t.descripcion
                  FROM PAQUETE_TRAMOS t
                  JOIN LUGARES lo ON lo.lugar_id = t.origen_id
                  JOIN LUGARES ld ON ld.lugar_id = t.destino_id
                 WHERE t.paquete_id = ?
                 ORDER BY t.dia_numero, t.hora_salida, t.orden """
,
                (rs, n) -> new TramoDTO(rs.getLong("tramo_id"), rs.getInt("dia_numero"), rs.getInt("orden"),
                        rs.getString("hora_salida"), rs.getLong("origen_id"), rs.getString("origen"),
                        rs.getLong("destino_id"), rs.getString("destino"), rs.getInt("duracion_min"),
                        rs.getString("descripcion") == null ? "" : rs.getString("descripcion")), paqueteId);
    }

    @Transactional
    public List<TramoDTO> guardarTramos(Long paqueteId, List<TramoRequestDTO> lista) {
        existe(paqueteId);
        List<TramoRequestDTO> ordenados = lista.stream()
                .sorted(java.util.Comparator.comparing(TramoRequestDTO::diaNumero).thenComparing(TramoRequestDTO::horaSalida))
                .toList();
        java.util.Set<Long> actuales = new java.util.HashSet<>(jdbc.queryForList(
                "SELECT tramo_id FROM PAQUETE_TRAMOS WHERE paquete_id = ?", Long.class, paqueteId));
        java.util.Set<Long> conservados = new java.util.HashSet<>();
        for (TramoRequestDTO t : ordenados) {
            if (t.origenId().equals(t.destinoId())) throw new BusinessException("El origen y el destino de un tramo deben ser distintos.");
            if (!lugarRepository.existsById(t.origenId()) || !lugarRepository.existsById(t.destinoId()))
                throw new BusinessException("Uno de los lugares de la ruta no existe.");
            if (t.tramoId() != null) {
                if (!actuales.contains(t.tramoId())) throw new ResourceNotFoundException("Tramo no encontrado con Id: " + t.tramoId());
                conservados.add(t.tramoId());
            }
        }
        for (Long id : actuales) {
            if (!conservados.contains(id)) jdbc.update("DELETE FROM PAQUETE_TRAMOS WHERE tramo_id = ?", id);
        }
        jdbc.update("UPDATE PAQUETE_TRAMOS SET orden = orden + 50 WHERE paquete_id = ?", paqueteId);
        Map<Integer, Integer> porDia = new java.util.HashMap<>();
        for (TramoRequestDTO t : ordenados) {
            int orden = porDia.merge(t.diaNumero(), 1, Integer::sum);
            String descripcion = t.descripcion() == null || t.descripcion().isBlank() ? null : t.descripcion().trim();
            if (t.tramoId() == null) {
                jdbc.update("INSERT INTO PAQUETE_TRAMOS (paquete_id, dia_numero, orden, origen_id, destino_id, hora_salida, "
                                + "duracion_min, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                        paqueteId, t.diaNumero(), orden, t.origenId(), t.destinoId(), t.horaSalida(), t.duracionMin(), descripcion);
            } else {
                jdbc.update("UPDATE PAQUETE_TRAMOS SET dia_numero = ?, orden = ?, origen_id = ?, destino_id = ?, hora_salida = ?, "
                                + "duracion_min = ?, descripcion = ? WHERE tramo_id = ?",
                        t.diaNumero(), orden, t.origenId(), t.destinoId(), t.horaSalida(), t.duracionMin(), descripcion, t.tramoId());
            }
        }
        return tramos(paqueteId);
    }

    @Transactional
    public GeneracionTrasladosDTO generarTraslados(Long salidaId) {
        Integer creados = jdbc.execute((java.sql.Connection con) -> {
            try (CallableStatement cs = con.prepareCall("BEGIN PKG_RUTAS.generar_traslados(?, ?, 1); END;")) {
                cs.setLong(1, salidaId);
                cs.registerOutParameter(2, Types.INTEGER);
                cs.execute();
                return cs.getInt(2);
            }
        });
        return new GeneracionTrasladosDTO(creados == null ? 0 : creados);
    }

    private void existe(Long paqueteId) {
        if (!paqueteRepository.existsById(paqueteId)) throw new ResourceNotFoundException("Paquete no encontrado con Id: " + paqueteId);
    }
}
