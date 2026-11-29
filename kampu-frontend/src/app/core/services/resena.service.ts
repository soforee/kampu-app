import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { EstadoResena, ResenaModeracion, ResenaPropia, ResenaPublica } from '../models';
import { API } from '../utils/api';

@Injectable({ providedIn: 'root' })
export class ResenaService {
  private http = inject(HttpClient);

  publicas(): Observable<ResenaPublica[]> {
    return this.http.get<ResenaPublica[]>(`${API}/resenas`);
  }

  propia(reservaId: number): Observable<ResenaPropia> {
    return this.http.get<ResenaPropia>(`${API}/portal/paquetes/${reservaId}/resena`);
  }

  opinar(reservaId: number, calificacion: number, comentario: string): Observable<ResenaPropia> {
    return this.http.post<ResenaPropia>(`${API}/portal/paquetes/${reservaId}/resena`, { calificacion, comentario });
  }

  paraModerar(estado: EstadoResena | ''): Observable<ResenaModeracion[]> {
    const q = estado ? `?estado=${estado}` : '';
    return this.http.get<ResenaModeracion[]>(`${API}/resenas/moderacion${q}`);
  }

  moderar(resenaId: number, estado: EstadoResena): Observable<void> {
    return this.http.put<void>(`${API}/resenas/${resenaId}/estado`, { estado });
  }
}
