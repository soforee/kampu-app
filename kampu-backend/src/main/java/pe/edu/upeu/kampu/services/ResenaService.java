package pe.edu.upeu.kampu.services;

import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.edu.upeu.kampu.dto.ResenaDTOs;
import pe.edu.upeu.kampu.exception.AccesoDenegadoException;
import pe.edu.upeu.kampu.repository.PortalJdbc;
import pe.edu.upeu.kampu.seguridad.SesionActual;
import pe.edu.upeu.kampu.seguridad.SesionUsuario;

import java.sql.CallableStatement;
import java.sql.Date;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.List;

@Service
public class ResenaService {
    private final JdbcTemplate jdbc;
    private final PortalJdbc portal;

    public ResenaService(JdbcTemplate jdbc, PortalJdbc portal) {
        this.jdbc = jdbc;
        this.portal = portal;
    }

    @Transactional(readOnly = true)
    public List<ResenaDTOs.Publica> publicas() {
        return jdbc.query("SELECT resena_id, nombre_publico, paquete_nombre, calificacion, comentario, fecha_viaje "
                        + "FROM VW_RESENAS_PUBLICAS ORDER BY fecha_moderacion DESC FETCH FIRST 9 ROWS ONLY",
                (rs, i) -> new ResenaDTOs.Publica(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getInt(4),
                        rs.getString(5), fecha(rs.getDate(6))));
    }

    public ResenaDTOs.Propia propia(Long reservaId) {
        Long clienteId = clienteActual();
        portal.ejecutar(con -> {
            try (CallableStatement cs = con.prepareCall("{call PKG_GESTION_PAQUETES_CLIENTE.exigir_propietario(?, ?)}")) {
                cs.setLong(1, clienteId);
                cs.setLong(2, reservaId);
                cs.execute();
            }
            return null;
        });
        List<ResenaDTOs.Propia> existente = portal.jdbc().query(
                "SELECT calificacion, comentario, estado FROM RESENAS WHERE reserva_id = ? AND cliente_id = ?",
                (rs, i) -> new ResenaDTOs.Propia(false, rs.getInt(1), rs.getString(2), rs.getString(3)),
                reservaId, clienteId);
        if (!existente.isEmpty()) return existente.get(0);
        Integer habilitada = portal.jdbc().queryForObject(
                "SELECT COUNT(*) FROM RESERVAS r JOIN SALIDAS_PROGRAMADAS s ON s.salida_id = r.salida_id "
                        + "WHERE r.reserva_id = ? AND r.estado_reserva IN ('CONFIRMADA', 'COMPLETADA') "
                        + "AND s.estado <> 'CANCELADA' AND TRUNC(s.fecha_fin) < TRUNC(SYSDATE)",
                Integer.class, reservaId);
        return new ResenaDTOs.Propia(habilitada != null && habilitada > 0, null, null, null);
    }

    public ResenaDTOs.Propia registrar(Long reservaId, ResenaDTOs.NuevaResena dto) {
        Long clienteId = clienteActual();
        portal.ejecutar(con -> {
            try (CallableStatement cs = con.prepareCall("{call SP_REGISTRAR_RESENA(?, ?, ?, ?, ?)}")) {
                cs.setLong(1, clienteId);
                cs.setLong(2, reservaId);
                cs.setInt(3, dto.calificacion());
                cs.setString(4, dto.comentario().trim());
                cs.registerOutParameter(5, Types.NUMERIC);
                cs.execute();
                return null;
            }
        });
        return new ResenaDTOs.Propia(false, dto.calificacion(), dto.comentario().trim(), "PENDIENTE");
    }

    @Transactional(readOnly = true)
    public List<ResenaDTOs.Moderacion> paraModerar(String estado) {
        String filtro = estado == null || estado.isBlank() ? null : estado.trim().toUpperCase();
        return jdbc.query("SELECT rs.resena_id, rs.reserva_id, c.nombre_completo, c.email, p.nombre, rs.calificacion, "
                        + "rs.comentario, rs.estado, rs.fecha_creacion, rs.fecha_moderacion, rs.moderado_por "
                        + "FROM RESENAS rs JOIN CLIENTES c ON c.cliente_id = rs.cliente_id "
                        + "JOIN RESERVAS r ON r.reserva_id = rs.reserva_id "
                        + "JOIN SALIDAS_PROGRAMADAS s ON s.salida_id = r.salida_id "
                        + "JOIN PAQUETES_TOUR p ON p.paquete_id = s.paquete_id "
                        + "WHERE (? IS NULL OR rs.estado = ?) ORDER BY rs.fecha_creacion DESC FETCH FIRST 200 ROWS ONLY",
                (rs, i) -> new ResenaDTOs.Moderacion(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4),
                        rs.getString(5), rs.getInt(6), rs.getString(7), rs.getString(8), hora(rs.getTimestamp(9)),
                        hora(rs.getTimestamp(10)), rs.getString(11)),
                filtro, filtro);
    }

    @Transactional
    public void moderar(Long resenaId, String estado) {
        jdbc.execute((ConnectionCallback<Void>) con -> {
            try (CallableStatement cs = con.prepareCall("{call SP_MODERAR_RESENA(?, ?)}")) {
                cs.setLong(1, resenaId);
                cs.setString(2, estado);
                cs.execute();
            }
            return null;
        });
    }

    private static Long clienteActual() {
        SesionUsuario s = SesionActual.get();
        if (s == null || !s.esCliente() || s.clienteId() == null) {
            throw new AccesoDenegadoException("Esta sección es solo para clientes.");
        }
        return s.clienteId();
    }

    private static java.time.LocalDate fecha(Date d) {
        return d == null ? null : d.toLocalDate();
    }

    private static java.time.LocalDateTime hora(Timestamp t) {
        return t == null ? null : t.toLocalDateTime();
    }
}
