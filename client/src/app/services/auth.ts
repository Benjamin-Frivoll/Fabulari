import { Service, Inject, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface User {
    id: string;
    email: string;
    username: string;
    isSuperAdmin: boolean;
    groups: string[];
    inBanned: boolean;
}

@Service()
export class Auth {
    private http = inject(HttpClient);
    private apiUrl = 'http://localhost:3000/api';

    register(email: string, password: string): Observable<User> {
        return this.http.post<User>(`${this.apiUrl}/register`, { email, password });
    }

    login(email: string, password: string): Observable<User> {
        return this.http.post<User>(`${this.apiUrl}/login`, { email, password }).pipe(
            tap(user => {
                localStorage.setItem('currentUser', JSON.stringify(user));
            })
        );
    }

    logout(): void {
        localStorage.removeItem('currentUser');
    }

    getCurrentUser(): User | null {
        const stored = localStorage.getItem('currentUser');
        return stored ? JSON.parse(stored) : null;
    }

    isLoggedIn(): boolean {
        return this.getCurrentUser() !== null;
    }
}
