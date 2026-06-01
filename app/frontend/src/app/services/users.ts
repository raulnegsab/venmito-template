import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'user';
  created_at: string;
}

export interface CreateUserDto {
  name: string;
  email: string;
  password: string;
  role?: 'admin' | 'user';
}

export interface UpdateUserDto {
  name: string;
  email: string;
  password?: string;
  role?: 'admin' | 'user';
}

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly apiUrl = `${environment.apiUrl}/api/users`;
  constructor(private http: HttpClient) {}

  getAll(): Observable<User[]>                          { return this.http.get<User[]>(this.apiUrl); }
  create(dto: CreateUserDto): Observable<User>          { return this.http.post<User>(this.apiUrl, dto); }
  update(id: number, dto: UpdateUserDto): Observable<User> { return this.http.put<User>(`${this.apiUrl}/${id}`, dto); }
  delete(id: number): Observable<void>                  { return this.http.delete<void>(`${this.apiUrl}/${id}`); }
}
