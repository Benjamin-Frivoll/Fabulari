import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http'
import { Observable } from 'rxjs';

export interface GroupData {
    id: string;
    name: string;
    description: string;
    ageLimit: number;
    colourTheme: string;
    channels: string[];
    admins: string[];
    members: string[];
    bannedMembers: string[];
}

@Service()
export class Group {
    private http = inject(HttpClient);
    private apiUrl = 'https://localhost:3000/api';

    getGroups(): Observable<GroupData[]> {
        return this.http.get<GroupData[]>(`${this.apiUrl}/groups`);
    }

    getGroup(id: string): Observable<GroupData> {
        return this.http.get<GroupData>(`${this.apiUrl}/groups/${id}`);
    }

    createGroup(name: string, description: string, ageLimit: number, colourTheme: string, createdBy: string): Observable<GroupData> {
        return this.http.post<GroupData>(`${this.apiUrl}/groups`, { name, description, ageLimit, colourTheme, createdBy });
    }
}
