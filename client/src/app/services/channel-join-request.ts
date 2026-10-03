import { Service, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";

export interface ChannelJoinRequestData {
    id: string;
    channelId: any;
    groupId: any;
    requestedBy: any;
    status: 'pending' | 'approved' | 'rejected';
    reason: string;
    createdAt?: string;
    updatedAt?: string;
}

@Service()
export class ChannelJoinRequest {
    private http = inject(HttpClient);
    private apiUrl = 'http://127.0.0.1:3000/api';

    list(actor: string, groupId?: string, status?: string): Observable<ChannelJoinRequestData[]> {
        const groupParam = groupId ? `&groupId=${groupId}` : '';
        const statusParam = status ? `&status=${status}`: '';
        return this.http.get<ChannelJoinRequestData[]>(`${this.apiUrl}/channel-join-requests?actor=${actor}${groupParam}${statusParam}`);
    }

    create(channelId: string, requestedBy: string, reason?: string): Observable<ChannelJoinRequestData> {
        return this.http.post<ChannelJoinRequestData>(`${this.apiUrl}/channel-join-requests`, {
            channelId, requestedBy, reason: reason || ''
        });
    }

    approve(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/channel-join-requests/${id}/approve`, { actor });
    }

    reject(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/channel-join-requests/${id}/reject`, { actor });
    }
}