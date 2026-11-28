import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PersonaReniec } from '../models';
import { API } from '../utils/api';

@Injectable({ providedIn: 'root' })
export class ReniecService {
  private http = inject(HttpClient);

  consultarDni(numero: string): Observable<PersonaReniec> {
    return this.http.get<PersonaReniec>(`${API}/documentos/dni/${encodeURIComponent(numero.trim())}`);
  }
}
