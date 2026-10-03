import { Service, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";

export interface GroupJoinRequestData {
    id: string;
    groupId: any;
    requestedBy: any;
    status: 'pending' | 'approved' | 'rejected';
    reason: string;
    createdAt?: string;
    updatedAt?: string;
}

@Service()
export class GroupJoinRequest {
    private http = inject(HttpClient);
    private apiUrl = 'http://127.0.0.1:3000/api';

    list(actor: string, status?: string): Observable<GroupJoinRequestData[]> {
        const statusParam = status ? `&status=${status}` : '';
        return this.http.get<GroupJoinRequestData[]>(`${this.apiUrl}/group-join-requests?actor=${actor}${statusParam}`);
    }

    create(groupId: string, requestedBy: string, reason?: string): Observable<GroupJoinRequestData> {
        return this.http.post<GroupJoinRequestData>(`${this.apiUrl}/group-join-requests`, {
            groupId, requestedBy, reason: reason || ''
        });
    }

    approve(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/group-join-requests/${id}/approve`, { actor });
    }

    reject(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/group-join-requests/${id}/reject`, { actor });
    }
}