import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ChannelRequestData {
    id: string;
    channelName: string;
    groupId: any;
    requestedBy: any;
    status: 'pending' | 'approved' | 'rejected';
    reason: string;
    createdAt?: string;
    udatedAt?: string;
}

@Service()
export class ChannelRequest {
    private http = inject(HttpClient);
    private apiUrl = 'http://127.0.0.1:3000/api';

    list(actor: string, groupId?: string, status?: string): Observable<ChannelRequestData[]> {
        const groupParam = groupId ? `&groupId=${groupId}` : '';
        const statusParam = status ? `&status=${status}` : '';
        const url = `${this.apiUrl}/channel-requests?actor=${actor}${groupParam}${statusParam}`;

        return this.http.get<ChannelRequestData[]>(url);
    }

    create(channelName: string, groupId: string, requestedBy: string, reason?: string): Observable<ChannelRequestData> {
        return this.http.post<ChannelRequestData>(`${this.apiUrl}/channel-requests`, {
            channelName, groupId, requestedBy, reason: reason || ''
        });
    }

    approve(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/channel-requests/${id}/approve`, { actor });
    }

    reject(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/channel-requests/${id}/reject`, { actor });
    }
}