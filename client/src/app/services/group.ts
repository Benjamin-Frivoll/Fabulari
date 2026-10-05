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

export interface GroupMember {
    id: string;
    email: string;
    username: string;
    isAdmin: boolean;
}

export interface BannedUser {
    id: string;
    email: string;
    username: string;
}

export interface GroupMembersResponse {
    members: GroupMember[];
    banned: BannedUser[];
}

export interface BannedSystemUser {
    id: string;
    email: string;
    username: string;
    groups: string[];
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

    getMembers(groupId: string, actor: string): Observable<GroupMembersResponse> {
        return this.http.get<GroupMembersResponse>(`${this.apiUrl}/groups/${groupId}/members?actor=${actor}`);
    }

    updateSettings(groupId: string, actor: string, data: { name?: string, description?: string, ageLimit?: number, colourTheme?: string }): Observable<GroupData> {
        return this.http.patch<GroupData>(`${this.apiUrl}/groups/${groupId}`, { actor, ...data });
    }

    promote(groupId: string, actor: string, userId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/groups/${groupId}/promote`, { actor, userId });
    }

    demote(groupId: string, actor: string, userId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/groups/${groupId}/demote`, { actor, userId });
    }

    kick(groupId: string, actor: string, userId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/groups/${groupId}/kick`, { actor, userId });
    }

    ban(groupId: string, actor: string, userId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/groups/${groupId}/ban`, { actor, userId });
    }

    unban(groupId: string, actor: string, userId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/groups/${groupId}/unban`, { actor, userId });
    }

    getBannedUsers(actor: string): Observable<BannedSystemUser[]> {
    return this.http.get<BannedSystemUser[]>(`${this.apiUrl}/banned-users?actor=${actor}`);
}
}
