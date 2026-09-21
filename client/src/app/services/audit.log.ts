import { Service, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";

export interface AuditLogEntryData {
    id: string;
    type: string;
    actor: any;
    target: string;
    details: string;
    timeStamp: string;
}

@Service()
export class AuditLog {
    private http = inject(HttpClient);
    private apiUrl = 'http://127.0.0.1:3000/api';

    list(actor: string, type?: string, limit?: number): Observable<AuditLogEntryData[]> {
        const typeParam = type ? `&type=${type}` : '';
        const limitParam = limit ? `&limit=${limit}` : '';

        return this.http.get<AuditLogEntryData[]>(`${this.apiUrl}/audit-log?actor=${actor}${typeParam}${limitParam}`);
    }

    listTypes(actor: string): Observable<string[]> {
        return this.http.get<string[]>(`${this.apiUrl}/audit-log/types?actor=${actor}`);
    }
}