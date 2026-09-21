import { Service, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";

export interface GroupDeletionRequestData {
    id: string;
    groupId: any;
    requestedBy: any;
    status: 'pending' | 'approved' | 'rejected';
    reason: string;
    createdAt?: string;
    updatedAt?: string;
}

@Service()
export class GroupDeletionRequest {
    private http = inject(HttpClient);
    private apiUrl = 'http://127.0.0.1:3000/api';

    list(actor: string, status?: string): Observable<GroupDeletionRequestData[]> {
        const stausParam = status ? `&status=${status}` : '';

        return this.http.get<GroupDeletionRequestData[]>(`${this.apiUrl}/group-deletion-requests?actor=${actor}${stausParam}`);
    }

    create(groupId: string, requestedBy: string, reason?: string): Observable<GroupDeletionRequestData> {
        return this.http.post<GroupDeletionRequestData>(`${this.apiUrl}/group-deletion-requests`, {
            groupId, requestedBy, reason: reason || ''
        });
    }

    approve(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/group-deletion-requests/${id}/approve`, { actor });
    }

    reject(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/group-deletion-requests/${id}/reject`, { actor });
    }
}