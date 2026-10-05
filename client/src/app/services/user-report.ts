import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface UserReportData {
    id: string;
    groupId: any;
    reportedBy: any;
    targetUser: any;
    action: 'ban' | 'kick';
    status: 'pending' | 'approved' | 'rejected';
    reason: string;
    createdAt?: string;
    updatedAt?: string;
}

@Service()
export class UserReport {
    private http = inject(HttpClient);
    private apiUrl = 'http://127.0.0.1:3000/api';

    create(groupId: string, reportedBy: string, targetUser: string, action: 'ban' | 'kick', reason?: string): Observable<UserReportData> {
        return this.http.post<UserReportData>(`${this.apiUrl}/user-reports`, {
            groupId, reportedBy, targetUser, action, reason: reason || ''
        });
    }

    list(actor: string, groupId?: string, status?: string): Observable<UserReportData[]> {
        let params = `?actor=${actor}`;
        if(groupId) { params += `&groupId=${groupId}`; }
        if(status) { params += `&status=${status}`; }
        return this.http.get<UserReportData[]>(`${this.apiUrl}/user-reports${params}`);
    }

    approve(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/user-reports/${id}/approve`, { actor });
    }

    reject(id: string, actor: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/user-reports/${id}/reject`, { actor });
    }
}