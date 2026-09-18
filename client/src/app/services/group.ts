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
    private apiUrl = 'http://127.0.0.1:3000/api';

    getGroups(): Observable<GroupData[]> {
        return this.http.get<GroupData[]>(`${this.apiUrl}/groups`);
    }

    getGroup(id: string): Observable<GroupData> {
        return this.http.get<GroupData>(`${this.apiUrl}/groups/${id}`);
    }

    requestGroup(groupName: string, description: string, ageLimit: number, colourTheme: string, requestedBy: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/group-requests`, { 
            groupName, description, ageLimit, colourTheme, requestedBy 
        });
    }
}
