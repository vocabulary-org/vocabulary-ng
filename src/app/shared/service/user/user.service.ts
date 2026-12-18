// user.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { User } from '../../model/user.model';
import { environment as env }  from '../../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class UserService {

  private readonly apiUrl = `${env.apiBaseUrl}/public/users`;
  private readonly apiDeleteUrl = `${env.apiBaseUrl}/me/users`;

  constructor(private http: HttpClient) {}

  createUser(user: User, turnstileToken?: string): Observable<HttpResponse<User>> {
    const headers: Record<string, string> = {};
    if (turnstileToken) {
      headers['CF-Turnstile-Response'] = turnstileToken;
    }
    // Workaround: the API's KeycloakUser has a primitive `boolean isAdmin`, and since the
    // Spring Boot 4 / Jackson 3 upgrade a missing primitive fails the request with
    // 400 "Failed to read request". Remove once the API no longer requires the field.
    const body = { ...user, isAdmin: false };
    return this.http.post<User>(
      `${this.apiUrl}`,
      body,
      { observe: 'response', headers }
    );
  }

  deleteUser(): Observable<void> {
    return this.http.delete<void>(`${this.apiDeleteUrl}`);
  }
}
