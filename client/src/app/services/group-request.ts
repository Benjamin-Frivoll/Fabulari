import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface GroupRequestData {
    id: string;
    groupName: string;
    description: string;
    ageLimit: number;
    colourTheme: string;
    requestedBy: any;
    status: 'pending' | 'approved' | 'rejected';
    reason: string;
    approvedGroupId: string | null;
    createdAt?: string;
    updatedAt?: string;
}

@Service()
export class GroupRequest {
    private http = inject(HttpClient);
    private apiUrl = 'http://127.0.0.1:3000/api';

    list(actor: string, status?: string): Observable<GroupRequestData[]> {
        const statusParam = status ? `&status=${status}` : '';
        return this.http.get<GroupRequestData[]>(`${this.apiUrl}/group-requests?actor=${actor}${statusParam}`);
    }

    create(groupName: string, description: string, ageLimit: number, colourTheme: string, requestedBy: string, reason?: string): Observable<GroupRequestData> {
        return this.http.post<GroupRequestData>(`${this.apiUrl}/group-requests`, {
            groupName, description, ageLimit, colourTheme, requestedBy, reason: reason || ''
        });
    }

    approve(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/group-requests/${id}/approve`, { actor });
    }

    reject(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/group-requests/${id}/reject`, { actor });
    }
}