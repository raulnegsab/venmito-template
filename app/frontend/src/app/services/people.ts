import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface PersonLocation {
  City: string;
  Country: string;
}

export interface Person {
  id: string;
  first_name: string;
  last_name: string;
  telephone: string;
  email: string;
  devices: string[];
  location: PersonLocation;
  dob: string;
}

export interface CreatePersonDto {
  first_name: string;
  last_name: string;
  telephone: string;
  email: string;
  devices: string[];
  location: PersonLocation;
  dob: string;
}

@Injectable({ providedIn: 'root' })
export class PeopleService {
  private readonly apiUrl = `${environment.apiUrl}/api/people`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Person[]> {
    return this.http.get<Person[]>(this.apiUrl);
  }

  create(dto: CreatePersonDto): Observable<Person> {
    return this.http.post<Person>(this.apiUrl, dto);
  }

  update(id: string, dto: CreatePersonDto): Observable<Person> {
    return this.http.put<Person>(`${this.apiUrl}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
